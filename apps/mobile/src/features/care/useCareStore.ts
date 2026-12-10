import { randomUUID } from "expo-crypto";
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import type { CareInput } from "@/features/care/careSchema";
import type {
	Care,
	CareLog,
	CareOutcome,
	CareType,
	FrequencyUnit,
} from "@/features/care/careTypes";
import { database } from "@/utils/database";
import { toISODate } from "@/utils/dates";

type CareRow = {
	id: string;
	plant_id: string;
	type: CareType;
	frequency_amount: number | null;
	frequency_unit: FrequencyUnit | null;
	period_start_month: number | null;
	period_end_month: number | null;
	last_done_at: string | null;
	started_at: string;
	snoozed_until: string | null;
	reminder: number;
};

export type CareLogRow = {
	id: string;
	plant_id: string;
	type: CareType;
	outcome: CareOutcome;
	date: string;
	created_at: string;
	previous_last_done_at: string | null;
	previous_snoozed_until: string | null;
};

const toCare = (row: CareRow): Care => ({
	id: row.id,
	plantId: row.plant_id,
	type: row.type,
	frequency:
		row.frequency_amount && row.frequency_unit
			? { amount: row.frequency_amount, unit: row.frequency_unit }
			: null,
	period:
		row.period_start_month && row.period_end_month
			? { startMonth: row.period_start_month, endMonth: row.period_end_month }
			: null,
	lastDoneAt: row.last_done_at,
	startedAt: row.started_at,
	snoozedUntil: row.snoozed_until,
	reminder: Boolean(row.reminder),
});

export const toCareLog = (row: CareLogRow): CareLog => ({
	id: row.id,
	plantId: row.plant_id,
	type: row.type,
	outcome: row.outcome,
	date: row.date,
	createdAt: row.created_at,
	previousLastDoneAt: row.previous_last_done_at,
	previousSnoozedUntil: row.previous_snoozed_until,
});

// Same order as the columns of insertCare and updateCare
const settingsParams = ({
	frequency,
	period,
	lastDoneAt,
	reminder,
}: CareInput) => [
	frequency?.amount ?? null,
	frequency?.unit ?? null,
	period?.startMonth ?? null,
	period?.endMonth ?? null,
	lastDoneAt,
	Number(reminder),
];

const today = () => toISODate(new Date());

type CareState = {
	cares: Care[];
	// Only today's, to show what was done and allow undoing it
	logs: CareLog[];
	trackWatering: (plantId: string) => Promise<string>;
	createCare: (plantId: string, input: CareInput) => Promise<string>;
	updateCare: (id: string, input: CareInput) => Promise<void>;
	setReminder: (id: string, reminder: boolean) => Promise<void>;
	// Resolve to whether the care was logged: not while saving it, nor when already done today
	markDone: (id: string) => Promise<boolean>;
	// Resolves to how many were logged: all of them or, on any failure, none
	markAllDone: (ids: string[]) => Promise<number>;
	skipCare: (id: string, snoozedUntil: string) => Promise<boolean>;
	undo: (log: CareLog) => Promise<void>;
	stopCare: (id: string) => Promise<void>;
	forgetPlant: (plantId: string) => void;
};

// Sync reads so the screens have the cares on the first render, and again after a backup is restored
export const loadCares = () =>
	database.getAllSync<CareRow>("SELECT * FROM care").map(toCare);
export const loadTodayLogs = () =>
	database
		.getAllSync<CareLogRow>(
			"SELECT * FROM care_log WHERE date = ? ORDER BY created_at",
			today(),
		)
		.map(toCareLog);

const withPatch = (cares: Care[], id: string, patch: Partial<Care>) =>
	cares.map((care) => (care.id === id ? { ...care, ...patch } : care));

// Guards against a double tap, or a tap during a swipe, logging a care twice
const busyCares = new Set<string>();

export const useCareStore = create<CareState>()((set, get) => {
	const findCare = (id: string) => get().cares.find((care) => care.id === id);

	const patchCare = (id: string, patch: Partial<Care>) =>
		set(({ cares }) => ({ cares: withPatch(cares, id, patch) }));

	const insertCare = async (care: Care) => {
		await database.runAsync(
			`INSERT INTO care (id, plant_id, type, frequency_amount, frequency_unit, period_start_month, period_end_month, last_done_at, reminder, started_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			care.id,
			care.plantId,
			care.type,
			...settingsParams(care),
			care.startedAt,
		);
		set(({ cares }) => ({ cares: [...cares, care] }));
		return care.id;
	};

	const updateProgress = (
		id: string,
		lastDoneAt: string | null,
		snoozedUntil: string | null,
	) =>
		database.runAsync(
			"UPDATE care SET last_done_at = ?, snoozed_until = ? WHERE id = ?",
			lastDoneAt,
			snoozedUntil,
			id,
		);

	// A care is done once a day, a second one would outlive an undo
	const doneToday = (care: Care) =>
		get().logs.some(
			(log) =>
				log.outcome === "done" &&
				log.date === today() &&
				log.plantId === care.plantId &&
				log.type === care.type,
		);

	const newLog = (care: Care, outcome: CareOutcome): CareLog => ({
		id: randomUUID(),
		plantId: care.plantId,
		type: care.type,
		outcome,
		date: today(),
		createdAt: new Date().toISOString(),
		previousLastDoneAt: care.lastDoneAt,
		previousSnoozedUntil: care.snoozedUntil,
	});

	const insertLog = (entry: CareLog) =>
		database.runAsync(
			`INSERT INTO care_log (id, plant_id, type, outcome, date, created_at, previous_last_done_at, previous_snoozed_until)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
			entry.id,
			entry.plantId,
			entry.type,
			entry.outcome,
			entry.date,
			entry.createdAt,
			entry.previousLastDoneAt,
			entry.previousSnoozedUntil,
		);

	// The logs and the cares move together, or not at all
	const logAndUpdate = async (
		cares: Care[],
		outcome: CareOutcome,
		progress: (care: Care) => Pick<Care, "lastDoneAt" | "snoozedUntil">,
	) => {
		const free = cares.filter(
			(care) =>
				!busyCares.has(care.id) && !(outcome === "done" && doneToday(care)),
		);
		for (const care of free) busyCares.add(care.id);
		try {
			const changes = free.map((care) => ({
				care,
				entry: newLog(care, outcome),
				...progress(care),
			}));
			if (!changes.length) return 0;
			await database.withTransactionAsync(async () => {
				for (const { care, entry, lastDoneAt, snoozedUntil } of changes) {
					await insertLog(entry);
					await updateProgress(care.id, lastDoneAt, snoozedUntil);
				}
			});
			const changed = new Map(
				changes.map((change) => [change.care.id, change]),
			);
			set(({ cares, logs }) => ({
				cares: cares.map((care) => {
					const change = changed.get(care.id);
					return change
						? {
								...care,
								lastDoneAt: change.lastDoneAt,
								snoozedUntil: change.snoozedUntil,
							}
						: care;
				}),
				logs: [...logs, ...changes.map(({ entry }) => entry)],
			}));
			return changes.length;
		} finally {
			for (const care of free) busyCares.delete(care.id);
		}
	};

	const findCares = (ids: string[]) =>
		ids.map(findCare).filter((care): care is Care => care !== undefined);

	const doneProgress = () => ({
		lastDoneAt: today(),
		snoozedUntil: null,
	});

	return {
		cares: loadCares(),
		logs: loadTodayLogs(),
		trackWatering: (plantId) =>
			insertCare({
				id: randomUUID(),
				plantId,
				type: "watering",
				frequency: null,
				period: null,
				lastDoneAt: null,
				startedAt: today(),
				snoozedUntil: null,
				reminder: true,
			}),
		createCare: (plantId, input) =>
			insertCare({
				id: randomUUID(),
				plantId,
				...input,
				startedAt: today(),
				snoozedUntil: null,
			}),
		updateCare: async (id, input) => {
			await database.runAsync(
				`UPDATE care SET frequency_amount = ?, frequency_unit = ?, period_start_month = ?, period_end_month = ?, last_done_at = ?, reminder = ?
				WHERE id = ?`,
				...settingsParams(input),
				id,
			);
			const { type, ...settings } = input;
			patchCare(id, settings);
		},
		setReminder: async (id, reminder) => {
			await database.runAsync(
				"UPDATE care SET reminder = ? WHERE id = ?",
				Number(reminder),
				id,
			);
			patchCare(id, { reminder });
		},
		markDone: async (id) =>
			(await logAndUpdate(findCares([id]), "done", doneProgress)) > 0,
		markAllDone: (ids) => logAndUpdate(findCares(ids), "done", doneProgress),
		skipCare: async (id, snoozedUntil) =>
			(await logAndUpdate(findCares([id]), "skipped", (care) => ({
				lastDoneAt: care.lastDoneAt,
				snoozedUntil,
			}))) > 0,
		// Only for a log of undoableLogIds, so the care found is the one it was logged on
		undo: async (entry) => {
			const care = get().cares.find(
				(care) => care.plantId === entry.plantId && care.type === entry.type,
			);
			let deleted = false;
			await database.withTransactionAsync(async () => {
				const { changes } = await database.runAsync(
					"DELETE FROM care_log WHERE id = ?",
					entry.id,
				);
				// A stale log, undone twice, would roll back whatever came after it
				deleted = changes > 0;
				if (deleted && care) {
					await updateProgress(
						care.id,
						entry.previousLastDoneAt,
						entry.previousSnoozedUntil,
					);
				}
			});
			if (!deleted) return;
			set(({ cares, logs }) => ({
				cares: care
					? withPatch(cares, care.id, {
							lastDoneAt: entry.previousLastDoneAt,
							snoozedUntil: entry.previousSnoozedUntil,
						})
					: cares,
				logs: logs.filter((log) => log.id !== entry.id),
			}));
		},
		stopCare: async (id) => {
			const care = findCare(id);
			if (!care) return;
			await database.withTransactionAsync(async () => {
				await database.runAsync("DELETE FROM care WHERE id = ?", id);
				await database.runAsync(
					"DELETE FROM care_log WHERE plant_id = ? AND type = ? AND date = ?",
					care.plantId,
					care.type,
					today(),
				);
			});
			set(({ cares, logs }) => ({
				cares: cares.filter((tracked) => tracked.id !== id),
				logs: logs.filter(
					(log) => log.plantId !== care.plantId || log.type !== care.type,
				),
			}));
		},
		// The database cascades the plant deletion, only the memory is left
		forgetPlant: (plantId) =>
			set(({ cares, logs }) => ({
				cares: cares.filter((care) => care.plantId !== plantId),
				logs: logs.filter((log) => log.plantId !== plantId),
			})),
	};
});

export const usePlantCares = (plantId: string) =>
	useCareStore(
		useShallow((state) =>
			state.cares.filter((care) => care.plantId === plantId),
		),
	);
