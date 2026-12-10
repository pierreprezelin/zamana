import {
	Directory,
	File,
	type FileHandle,
	FileMode,
	Paths,
} from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { z } from "zod";
import { FREQUENCY_MAX } from "@/features/care/careSchema";
import {
	CARE_OUTCOMES,
	CARE_TYPES,
	FREQUENCY_UNITS,
} from "@/features/care/careTypes";
import {
	loadCares,
	loadTodayLogs,
	useCareStore,
} from "@/features/care/useCareStore";
import {
	loadEntries,
	useHistoryStore,
} from "@/features/history/useHistoryStore";
import {
	deleteFile,
	deletePhoto,
	PHOTO_NAME,
	photosDirectory,
} from "@/features/plants/plantPhoto";
import {
	ARCHIVE_REASONS,
	FLOWERING_TYPES,
	LIFESPANS,
	PLANT_LOCATIONS,
	PLANT_ORIGINS,
	PLANT_TYPES,
} from "@/features/plants/plantSchema";
import { loadPlants, usePlantStore } from "@/features/plants/usePlantStore";
import { loadName, useUserStore } from "@/features/user/useUserStore";
import { database } from "@/utils/database";
import { toISODate } from "@/utils/dates";
import { t } from "@/utils/i18n";
import { MIGRATIONS } from "@/utils/migrations";

// The file: MAGIC, the length of the header on 4 bytes, the header as JSON, then each photo's bytes in its order
const MAGIC = "ZAMANA";
const PREFIX_LENGTH = MAGIC.length + 4;
const FORMAT = 1;
// The tables of a garden weigh a few MB at most: anything above is not a backup
const MAX_HEADER_LENGTH = 16 * 1024 * 1024;
// A saved photo weighs a few hundred KB
const MAX_PHOTO_SIZE = 32 * 1024 * 1024;
// In the order of their foreign keys, so the rows insert one table after the other
const TABLES = ["user", "plant", "care", "care_log", "history_entry"] as const;
type Table = (typeof TABLES)[number];

const text = z.string();
// Ids go into the screens' paths: a "/" or a "?" would lead elsewhere
const id = z.string().regex(/^[A-Za-z0-9-]+$/);
const optionalText = z.string().nullable();
const flag = z.union([z.literal(0), z.literal(1)]);
const level = z.int().min(1).max(3);
const month = z.int().min(1).max(12).nullable();
// The due dates are computed from these
const day = z.iso.date();
const optionalDay = day.nullable();
// Written by toISOString, then shown and sorted
const time = z.iso.datetime();
// A value an older app may have stored: dropped rather than refusing the whole backup
const optionalOption = <T extends readonly [string, ...string[]]>(options: T) =>
	z.enum(options).nullable().catch(null);

// The rows as SQLite stores them: an unknown column is stripped, a missing one takes its default
const rowSchemas = {
	user: z.object({ id: z.literal(1), name: optionalText }),
	plant: z.object({
		id,
		photo: optionalText,
		nickname: optionalText,
		name: text,
		type: optionalOption(PLANT_TYPES),
		scientific_name: optionalText,
		origin: optionalOption(PLANT_ORIGINS),
		acquired_at: optionalDay,
		location: optionalOption(PLANT_LOCATIONS),
		born_at: optionalDay,
		light: level,
		watering: level,
		temperature: level,
		humidity: level,
		outdoor: flag,
		toxic: flag,
		flowering_seasons: text,
		flowering_type: optionalOption(FLOWERING_TYPES),
		lifespan: optionalOption(LIFESPANS),
		notes: optionalText,
		created_at: time,
		updated_at: time,
		archived_at: time.nullable(),
		archive_reason: optionalOption(ARCHIVE_REASONS),
		// Added by the first migration
		photo_credit: optionalText.optional(),
	}),
	care: z
		.object({
			id,
			plant_id: id,
			type: z.enum(CARE_TYPES),
			frequency_amount: z.int().min(1).max(FREQUENCY_MAX).nullable(),
			frequency_unit: z.enum(FREQUENCY_UNITS).nullable(),
			period_start_month: month,
			period_end_month: month,
			last_done_at: optionalDay,
			started_at: day,
			snoozed_until: optionalDay,
			reminder: flag,
		})
		// Half of a frequency or of a period would be dropped when read, the care left without a schedule
		.refine(
			(care) =>
				(care.frequency_amount === null) === (care.frequency_unit === null) &&
				(care.period_start_month === null) === (care.period_end_month === null),
		),
	care_log: z.object({
		id,
		plant_id: id,
		type: z.enum(CARE_TYPES),
		outcome: z.enum(CARE_OUTCOMES),
		date: day,
		created_at: time,
		previous_last_done_at: optionalDay,
		previous_snoozed_until: optionalDay,
	}),
	history_entry: z.object({
		id,
		plant_id: id,
		photo: optionalText,
		note: optionalText,
		created_at: time,
		updated_at: time,
	}),
};

const headerSchema = z.object({
	app: z.literal("zamana"),
	format: z.int().min(1),
	schemaVersion: z.int().min(0),
});

const allDistinct = (values: string[]) =>
	new Set(values).size === values.length;

const backupSchema = headerSchema.extend({
	format: z.literal(FORMAT),
	exportedAt: text,
	tables: z
		.object({
			user: z.array(rowSchemas.user).max(1),
			plant: z.array(rowSchemas.plant),
			care: z.array(rowSchemas.care),
			care_log: z.array(rowSchemas.care_log),
			history_entry: z.array(rowSchemas.history_entry),
		})
		// What SQLite would refuse, told as an invalid file rather than a failed import worth retrying
		.refine(({ plant, care, care_log, history_entry }) => {
			const plants = new Set(plant.map((row) => row.id));
			const ofPlants = [...care, ...care_log, ...history_entry];
			return (
				plants.size === plant.length &&
				allDistinct(care.map((row) => row.id)) &&
				allDistinct(care_log.map((row) => row.id)) &&
				allDistinct(history_entry.map((row) => row.id)) &&
				allDistinct(care.map((row) => `${row.plant_id} ${row.type}`)) &&
				ofPlants.every((row) => plants.has(row.plant_id))
			);
		}),
	photos: z
		.array(
			z.object({
				// Named like savePhoto names them, so no name leaves the photos folder
				name: z.string().regex(PHOTO_NAME),
				size: z.int().min(1).max(MAX_PHOTO_SIZE),
			}),
		)
		.refine((photos) => allDistinct(photos.map(({ name }) => name))),
});

export type Backup = z.infer<typeof backupSchema>;
// The header as read, to tell a file changed before it is restored
export type ReadBackup = Backup & { header: string };
type Row = Record<string, unknown>;

export class BackupError extends Error {
	constructor(readonly reason: "invalid" | "tooNew") {
		super(reason);
	}
}

const photoNames = (rows: { photo?: string | null }[]) =>
	rows.flatMap(({ photo }) => (photo && PHOTO_NAME.test(photo) ? [photo] : []));

const readRows = (table: Table) =>
	database.getAllSync<Row>(`SELECT * FROM ${table} ORDER BY rowid`);

const encoder = new TextEncoder();

export const collectBackup = () => {
	const tables = Object.fromEntries(
		TABLES.map((table) => [table, readRows(table)]),
	) as Backup["tables"];
	const photos = [
		...new Set(photoNames([...tables.plant, ...tables.history_entry])),
	].flatMap((name) => {
		const { exists, size } = new File(photosDirectory, name);
		// A photo the import would refuse would make the whole backup unusable
		return exists && size && size <= MAX_PHOTO_SIZE ? [{ name, size }] : [];
	});
	return {
		app: "zamana",
		format: FORMAT,
		schemaVersion: MIGRATIONS.length,
		exportedAt: new Date().toISOString(),
		tables,
		photos,
	} satisfies Backup;
};

// One photo in memory at a time, whatever the size of the garden
export const writeBackup = async (file: File) => {
	const backup = collectBackup();
	const header = encoder.encode(JSON.stringify(backup));
	if (header.length > MAX_HEADER_LENGTH) throw new Error("Header too long");
	const prefix = new Uint8Array(PREFIX_LENGTH);
	prefix.set(encoder.encode(MAGIC));
	new DataView(prefix.buffer).setUint32(MAGIC.length, header.length);

	file.create({ overwrite: true });
	const handle = file.open(FileMode.WriteOnly);
	try {
		await handle.writeBytes(prefix);
		await handle.writeBytes(header);
		for (const { name, size } of backup.photos) {
			const bytes = await new File(photosDirectory, name).bytes();
			// Its size is in the header: a photo changed meanwhile would shift the next ones
			if (bytes.length !== size) throw new Error(`${name} changed`);
			await handle.writeBytes(bytes);
		}
	} finally {
		handle.close();
	}
};

const isExport = (file: File | Directory): file is File =>
	file instanceof File && /^zamana-.*\.zamana$/.test(file.name);

export const exportBackup = async () => {
	// The garden is not left twice in the cache. The new file stays: an app may still read it once shared
	for (const file of new Directory(Paths.cache).list().filter(isExport)) {
		deleteFile(file);
	}
	const file = new File(Paths.cache, `zamana-${toISODate(new Date())}.zamana`);
	try {
		await writeBackup(file);
	} catch (error) {
		deleteFile(file);
		throw error;
	}
	await shareAsync(file.uri, {
		mimeType: "application/octet-stream",
		UTI: "public.data",
		dialogTitle: t("backup.export.title"),
	});
};

const readExactly = async (handle: FileHandle, length: number) => {
	const bytes = await handle.readBytes(length);
	if (bytes.length !== length) throw new BackupError("invalid");
	return bytes;
};

// Leaves the handle at the first photo
const readHeader = async (handle: FileHandle, fileSize: number) => {
	const prefix = await readExactly(handle, PREFIX_LENGTH);
	const magic = new TextDecoder().decode(prefix.subarray(0, MAGIC.length));
	const length = new DataView(
		prefix.buffer,
		prefix.byteOffset,
		prefix.byteLength,
	).getUint32(MAGIC.length);
	if (
		magic !== MAGIC ||
		length > MAX_HEADER_LENGTH ||
		PREFIX_LENGTH + length > fileSize
	) {
		throw new BackupError("invalid");
	}
	const header = await readExactly(handle, length);
	return { length, text: new TextDecoder().decode(header) };
};

const parseHeader = (text: string): Backup => {
	let json: unknown;
	try {
		json = JSON.parse(text);
	} catch {
		throw new BackupError("invalid");
	}
	const header = headerSchema.safeParse(json);
	if (!header.success) throw new BackupError("invalid");
	if (
		header.data.format > FORMAT ||
		header.data.schemaVersion > MIGRATIONS.length
	) {
		throw new BackupError("tooNew");
	}
	const backup = backupSchema.safeParse(json);
	if (!backup.success) throw new BackupError("invalid");
	return backup.data;
};

// Reads the tables and the list of photos, not the photos themselves
export const readBackup = async (file: File): Promise<ReadBackup> => {
	const handle = file.open(FileMode.ReadOnly);
	try {
		const { length, text } = await readHeader(handle, file.size);
		const backup = parseHeader(text);
		const photosSize = backup.photos.reduce((sum, { size }) => sum + size, 0);
		// A file cut short, like by a failed download, misses its last photos
		if (file.size !== PREFIX_LENGTH + length + photosSize) {
			throw new BackupError("invalid");
		}
		return { ...backup, header: text };
	} finally {
		handle.close();
	}
};

// JPEG, or PNG: a photo downloaded from the encyclopedia is saved as it comes
const isImage = (bytes: Uint8Array) =>
	(bytes[0] === 0xff && bytes[1] === 0xd8) ||
	(bytes[0] === 0x89 &&
		bytes[1] === 0x50 &&
		bytes[2] === 0x4e &&
		bytes[3] === 0x47);

// The columns come from the schemas, never from the file
const insertRow = (table: Table, row: Row) => {
	const columns = Object.keys(row);
	return database.runAsync(
		`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`,
		...columns.map((column) => row[column] as string | number | null),
	);
};

const reloadStores = () => {
	usePlantStore.setState({ plants: loadPlants() });
	useCareStore.setState({ cares: loadCares(), logs: loadTodayLogs() });
	useHistoryStore.setState({ entries: loadEntries() });
	useUserStore.setState({ name: loadName() });
};

// Replaces the whole garden: on any failure, the one on the phone stays as it was
export const restoreBackup = async (
	file: File,
	{ tables, photos, header }: ReadBackup,
) => {
	const previousPhotos = photoNames([
		...readRows("plant"),
		...readRows("history_entry"),
	]);
	const backupPhotos = new Set(photos.map(({ name }) => name));
	// A photo missing from the backup would show as broken
	const keepPhoto = <T extends { photo: string | null }>(row: T) => ({
		...row,
		photo: row.photo && backupPhotos.has(row.photo) ? row.photo : null,
	});
	const rows: Backup["tables"] = {
		...tables,
		plant: tables.plant.map((plant) => {
			const kept = keepPhoto(plant);
			return kept.photo ? kept : { ...kept, photo_credit: null };
		}),
		history_entry: tables.history_entry.map(keepPhoto),
	};
	const restoredPhotos = new Set(
		photoNames([...rows.plant, ...rows.history_entry]),
	);

	const written: File[] = [];
	const handle = file.open(FileMode.ReadOnly);
	try {
		// Changed since it was read, like a file synced meanwhile: its photos would no longer be where the header says
		const { text } = await readHeader(handle, file.size);
		if (text !== header) throw new BackupError("invalid");
		photosDirectory.create({ intermediates: true, idempotent: true });
		for (const { name, size } of photos) {
			const bytes = await readExactly(handle, size);
			if (!isImage(bytes)) throw new BackupError("invalid");
			// Only the photos a row uses, or they would stay unused
			if (!restoredPhotos.has(name)) continue;
			const photo = new File(photosDirectory, name);
			// One the phone's garden already uses, like on the phone that made the backup, is kept as is: any other may be cut short
			if (previousPhotos.includes(name) && photo.exists) continue;
			photo.create({ overwrite: true });
			written.push(photo);
			await photo.write(bytes);
		}
		await database.withTransactionAsync(async () => {
			// Deleting the plants cascades to their cares, logs and history
			await database.runAsync("DELETE FROM plant");
			await database.runAsync("DELETE FROM user");
			for (const table of TABLES) {
				for (const row of rows[table]) await insertRow(table, row);
			}
		});
	} catch (error) {
		for (const photo of written) deleteFile(photo);
		throw error;
	} finally {
		handle.close();
	}

	for (const name of previousPhotos) {
		if (!restoredPhotos.has(name)) deletePhoto(name);
	}
	reloadStores();
};
