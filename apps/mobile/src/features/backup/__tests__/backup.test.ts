import { MIGRATIONS } from "@/utils/migrations";

type SqliteParam = string | number | boolean | null | undefined;
// The part of node:sqlite used here, the app types leaving Node out
type NodeDatabase = {
	exec: (sql: string) => void;
	prepare: (sql: string) => {
		run: (...params: unknown[]) => unknown;
		get: (...params: unknown[]) => unknown;
		all: (...params: unknown[]) => unknown[];
	};
};

let mockSqlite: NodeDatabase;
// The files on the phone, by uri
const mockFiles = new Map<string, Uint8Array>();
const mockShare = jest.fn();

// The real SQLite of Node, so the schema, its foreign keys and the rollbacks run as on the phone
jest.mock("expo-sqlite", () => {
	const toSqlite = (params: SqliteParam[]) =>
		params.map((param) =>
			typeof param === "boolean" ? Number(param) : (param ?? null),
		);
	const transaction = async (task: () => Promise<void> | void) => {
		mockSqlite.exec("BEGIN");
		try {
			await task();
			mockSqlite.exec("COMMIT");
		} catch (error) {
			mockSqlite.exec("ROLLBACK");
			throw error;
		}
	};
	return {
		openDatabaseSync: () => ({
			execSync: (sql: string) => mockSqlite.exec(sql),
			getFirstSync: (sql: string, ...params: SqliteParam[]) =>
				mockSqlite.prepare(sql).get(...toSqlite(params)) ?? null,
			getAllSync: (sql: string, ...params: SqliteParam[]) =>
				mockSqlite.prepare(sql).all(...toSqlite(params)),
			getAllAsync: async (sql: string, ...params: SqliteParam[]) =>
				mockSqlite.prepare(sql).all(...toSqlite(params)),
			runAsync: async (sql: string, ...params: SqliteParam[]) =>
				mockSqlite.prepare(sql).run(...toSqlite(params)),
			withTransactionAsync: transaction,
			withTransactionSync: (task: () => void) => {
				mockSqlite.exec("BEGIN");
				try {
					task();
					mockSqlite.exec("COMMIT");
				} catch (error) {
					mockSqlite.exec("ROLLBACK");
					throw error;
				}
			},
		}),
	};
});

jest.mock("expo-file-system", () => {
	const join = (parts: unknown[]) =>
		parts
			.map((part) =>
				typeof part === "string" ? part : (part as { uri: string }).uri,
			)
			.join("/");
	const concat = (a: Uint8Array, b: Uint8Array) => {
		const joined = new Uint8Array(a.length + b.length);
		joined.set(a);
		joined.set(b, a.length);
		return joined;
	};
	class MockDirectory {
		uri: string;
		constructor(...parts: unknown[]) {
			this.uri = join(parts);
		}
		create() {}
		list() {
			return [...mockFiles.keys()]
				.filter((uri) => uri.startsWith(`${this.uri}/`))
				.map((uri) => new MockFile(uri));
		}
	}
	class MockFile {
		uri: string;
		constructor(...parts: unknown[]) {
			this.uri = join(parts);
		}
		get name() {
			return this.uri.split("/").at(-1);
		}
		get exists() {
			return mockFiles.has(this.uri);
		}
		get size() {
			return mockFiles.get(this.uri)?.length ?? 0;
		}
		create() {
			mockFiles.set(this.uri, new Uint8Array());
		}
		delete() {
			mockFiles.delete(this.uri);
		}
		async bytes() {
			return mockFiles.get(this.uri) ?? new Uint8Array();
		}
		async write(content: Uint8Array) {
			mockFiles.set(this.uri, content);
		}
		open() {
			const uri = this.uri;
			let offset = 0;
			return {
				readBytes: async (length: number) => {
					const bytes = (mockFiles.get(uri) ?? new Uint8Array()).slice(
						offset,
						offset + length,
					);
					offset += bytes.length;
					return bytes;
				},
				writeBytes: async (bytes: Uint8Array) => {
					mockFiles.set(
						uri,
						concat(mockFiles.get(uri) ?? new Uint8Array(), bytes),
					);
				},
				close: () => {},
			};
		}
	}
	return {
		File: MockFile,
		Directory: MockDirectory,
		FileMode: { ReadOnly: "r", WriteOnly: "w" },
		Paths: { document: "doc", cache: "cache" },
	};
});

jest.mock("expo-sharing", () => ({ shareAsync: mockShare }));
jest.mock("expo-image-manipulator", () => ({}));
jest.mock("expo-image-picker", () => ({}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "uuid" }));

const OLD_PHOTO = "11111111-1111-1111-1111-111111111111.jpg";
const PLANT_PHOTO = "22222222-2222-2222-2222-222222222222.jpg";
const ENTRY_PHOTO = "33333333-3333-3333-3333-333333333333.jpg";
const photoPath = (name: string) => `doc/plants/${name}`;
// JPEG files start with FF D8
const jpeg = (...content: number[]) => new Uint8Array([0xff, 0xd8, ...content]);
const PLANT_BYTES = jpeg(1, 2, 3);
const ENTRY_BYTES = jpeg(4, 5);
const OLD_BYTES = jpeg(9);

const BACKUP_PATH = "picked/garden.zamana";
const TABLES = ["user", "plant", "care", "care_log", "history_entry"];
const rowsOf = (table: string) =>
	mockSqlite.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all();
const allRows = () =>
	Object.fromEntries(TABLES.map((table) => [table, rowsOf(table)]));

const load = () => {
	let modules = {} as {
		backup: typeof import("@/features/backup/backup");
		plants: typeof import("@/features/plants/usePlantStore").usePlantStore;
		cares: typeof import("@/features/care/useCareStore").useCareStore;
		history: typeof import("@/features/history/useHistoryStore").useHistoryStore;
		user: typeof import("@/features/user/useUserStore").useUserStore;
		File: typeof import("expo-file-system").File;
		database: typeof import("@/utils/database").database;
	};
	jest.isolateModules(() => {
		modules = {
			backup: require("@/features/backup/backup"),
			plants: require("@/features/plants/usePlantStore").usePlantStore,
			cares: require("@/features/care/useCareStore").useCareStore,
			history: require("@/features/history/useHistoryStore").useHistoryStore,
			user: require("@/features/user/useUserStore").useUserStore,
			File: require("expo-file-system").File,
			database: require("@/utils/database").database,
		};
	});
	return modules;
};

const insertPlant = (id: string, photo: string | null) =>
	mockSqlite
		.prepare(
			`INSERT INTO plant (id, photo, name, created_at, updated_at, flowering_seasons, photo_credit)
			VALUES (?, ?, ?, '2026-01-01T10:00:00.000Z', '2026-01-02T10:00:00.000Z', '["spring"]', NULL)`,
		)
		.run(id, photo, `Plant ${id}`);

// A whole garden: every table, an old care log, the photos of a plant and of an entry
const seedGarden = () => {
	mockSqlite.prepare("INSERT INTO user (id, name) VALUES (1, 'Pierre')").run();
	insertPlant("plant-1", PLANT_PHOTO);
	mockSqlite
		.prepare(
			"UPDATE plant SET archived_at = '2026-02-01T10:00:00.000Z', archive_reason = 'given' WHERE id = 'plant-1'",
		)
		.run();
	mockSqlite
		.prepare(
			`INSERT INTO care (id, plant_id, type, frequency_amount, frequency_unit, last_done_at, started_at, reminder)
			VALUES ('care-1', 'plant-1', 'fertilizing', 2, 'week', '2026-03-01', '2026-01-01', 0)`,
		)
		.run();
	mockSqlite
		.prepare(
			`INSERT INTO care_log (id, plant_id, type, outcome, date, created_at)
			VALUES ('log-1', 'plant-1', 'watering', 'done', '2025-06-01', '2025-06-01T10:00:00.000Z')`,
		)
		.run();
	mockSqlite
		.prepare(
			`INSERT INTO history_entry (id, plant_id, photo, note, created_at, updated_at)
			VALUES ('entry-1', 'plant-1', ?, 'Repotted', '2026-01-03T10:00:00.000Z', '2026-01-03T10:00:00.000Z')`,
		)
		.run(ENTRY_PHOTO);
	mockFiles.set(photoPath(PLANT_PHOTO), PLANT_BYTES);
	mockFiles.set(photoPath(ENTRY_PHOTO), ENTRY_BYTES);
};

// Another garden on the phone, to be replaced
const seedOtherGarden = () => {
	insertPlant("other", OLD_PHOTO);
	mockFiles.set(photoPath(OLD_PHOTO), OLD_BYTES);
};

// Forged freely, the app's checks being what is under test
// biome-ignore lint/suspicious/noExplicitAny: broken on purpose
type Header = any;

// The file as the format describes it, to check it and to forge broken ones
const decode = (bytes: Uint8Array) => {
	const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(6);
	return {
		magic: new TextDecoder().decode(bytes.subarray(0, 6)),
		header: JSON.parse(
			new TextDecoder().decode(bytes.subarray(10, 10 + length)),
		) as Header,
		photos: bytes.subarray(10 + length),
	};
};
const encode = (header: unknown, photos: Uint8Array, magic = "ZAMANA") => {
	const text = new TextEncoder().encode(JSON.stringify(header));
	const bytes = new Uint8Array(10 + text.length + photos.length);
	bytes.set(new TextEncoder().encode(magic));
	new DataView(bytes.buffer).setUint32(6, text.length);
	bytes.set(text, 10);
	bytes.set(photos, 10 + text.length);
	return bytes;
};

// Exports the seeded garden to the picked file, then resets the phone
const exportGarden = async () => {
	seedGarden();
	const { backup, File } = load();
	await backup.writeBackup(new File(BACKUP_PATH));
	const expected = allRows();
	const bytes = mockFiles.get(BACKUP_PATH) as Uint8Array;
	resetPhone();
	mockFiles.set(BACKUP_PATH, bytes);
	return { bytes, expected };
};

const pickedFile = () => new (load().File)(BACKUP_PATH);

const readPicked = () => {
	const { backup } = load();
	return backup.readBackup(pickedFile());
};

const restorePicked = async () => {
	const modules = load();
	const file = new modules.File(BACKUP_PATH);
	await modules.backup.restoreBackup(
		file,
		await modules.backup.readBackup(file),
	);
	return modules;
};

const resetPhone = () => {
	const { DatabaseSync } = require("node:sqlite") as {
		DatabaseSync: new (path: string) => NodeDatabase;
	};
	mockSqlite = new DatabaseSync(":memory:");
	mockFiles.clear();
	// Creates the tables and runs the migrations
	load();
};

// Changes the header of the exported backup, its photos kept
const forge = async (change: (header: Header) => void, photos?: Uint8Array) => {
	const { bytes } = await exportGarden();
	const decoded = decode(bytes);
	change(decoded.header);
	mockFiles.set(BACKUP_PATH, encode(decoded.header, photos ?? decoded.photos));
};

const rejectionOf = async () => {
	const { backup } = load();
	try {
		await backup.readBackup(pickedFile());
	} catch (error) {
		if (error instanceof backup.BackupError) return error.reason;
		throw error;
	}
};

beforeEach(() => {
	jest.clearAllMocks();
	resetPhone();
});

describe("writeBackup", () => {
	it("holds the whole garden, then its photos one after the other, and nothing else", async () => {
		const { bytes, expected } = await exportGarden();
		const { magic, header, photos } = decode(bytes);

		expect(magic).toBe("ZAMANA");
		expect(Object.keys(header).sort()).toEqual(
			[
				"app",
				"exportedAt",
				"format",
				"photos",
				"schemaVersion",
				"tables",
			].sort(),
		);
		expect(header).toMatchObject({
			app: "zamana",
			format: 1,
			schemaVersion: MIGRATIONS.length,
		});
		expect(Object.keys(header.tables)).toEqual(TABLES);
		expect(header.tables).toEqual(expected);
		expect(header.photos).toEqual([
			{ name: PLANT_PHOTO, size: PLANT_BYTES.length },
			{ name: ENTRY_PHOTO, size: ENTRY_BYTES.length },
		]);
		expect([...photos]).toEqual([...PLANT_BYTES, ...ENTRY_BYTES]);
	});

	it("leaves out a photo too heavy for an import to accept", async () => {
		seedGarden();
		mockFiles.set(photoPath(ENTRY_PHOTO), new Uint8Array(33 * 1024 * 1024));
		const { backup, File } = load();

		await backup.writeBackup(new File(BACKUP_PATH));

		const { header } = decode(mockFiles.get(BACKUP_PATH) as Uint8Array);
		expect(header.photos.map(({ name }: { name: string }) => name)).toEqual([
			PLANT_PHOTO,
		]);
	});

	it("leaves out a photo missing from the phone", async () => {
		seedGarden();
		mockFiles.delete(photoPath(ENTRY_PHOTO));
		const { backup, File } = load();

		await backup.writeBackup(new File(BACKUP_PATH));

		const { header } = decode(mockFiles.get(BACKUP_PATH) as Uint8Array);
		expect(header.photos.map(({ name }: { name: string }) => name)).toEqual([
			PLANT_PHOTO,
		]);
	});
});

describe("exportBackup", () => {
	it("writes the backup to a dated file and shares it", async () => {
		jest.useFakeTimers({ now: new Date(2026, 11, 10, 12, 0) });
		seedGarden();
		mockFiles.set("cache/zamana-2026-12-01.zamana", new Uint8Array());
		mockFiles.set("cache/other.zamana", new Uint8Array());

		await load().backup.exportBackup();

		const uri = "cache/zamana-2026-12-10.zamana";
		expect(
			decode(mockFiles.get(uri) as Uint8Array).header.tables.plant,
		).toHaveLength(1);
		expect(mockShare).toHaveBeenCalledWith(uri, expect.any(Object));
		// The garden is not left twice in the cache, nor another app's file deleted
		expect(mockFiles.has("cache/zamana-2026-12-01.zamana")).toBe(false);
		expect(mockFiles.has("cache/other.zamana")).toBe(true);
		jest.useRealTimers();
	});
});

describe("readBackup", () => {
	it("reads the garden of a backup it wrote", async () => {
		await exportGarden();
		expect((await readPicked()).tables.plant).toHaveLength(1);
	});

	it.each([
		[
			"an empty file",
			() => {
				mockFiles.set(BACKUP_PATH, new Uint8Array());
			},
		],
		[
			"another app's file",
			() => {
				mockFiles.set(BACKUP_PATH, new TextEncoder().encode('{"hello": 1}'));
			},
		],
		[
			"a header that is not JSON",
			() => {
				mockFiles.set(
					BACKUP_PATH,
					encode("x", new Uint8Array()).map((byte, index) =>
						index === 10 ? 0x7b : byte,
					),
				);
			},
		],
		[
			"a file cut short",
			async () => {
				const { bytes } = await exportGarden();
				mockFiles.set(BACKUP_PATH, bytes.slice(0, -1));
			},
		],
		[
			"another app's name",
			() =>
				forge((header) => {
					header.app = "other";
				}),
		],
		[
			"an unknown format",
			() =>
				forge((header) => {
					header.format = "one";
				}),
		],
		[
			"an invalid row",
			() =>
				forge((header) => {
					header.tables.care[0].type = "singing";
				}),
		],
		[
			"an id that could reach another screen",
			() =>
				forge((header) => {
					header.tables.plant[0].id = "../settings";
				}),
		],
		[
			"a frequency beyond what the form allows",
			() =>
				forge((header) => {
					header.tables.care[0].frequency_amount = 100;
				}),
		],
		[
			"a plant date that is not a date",
			() =>
				forge((header) => {
					header.tables.plant[0].acquired_at = "last spring";
				}),
		],
		[
			"a care date that is not a date",
			() =>
				forge((header) => {
					header.tables.care[0].last_done_at = "yesterday";
				}),
		],
		[
			"a time that is not a time",
			() =>
				forge((header) => {
					header.tables.plant[0].created_at = "zzz";
				}),
		],
		[
			"a care of a plant missing from the backup",
			() =>
				forge((header) => {
					header.tables.care[0].plant_id = "missing";
				}),
		],
		[
			"a plant listed twice",
			() =>
				forge((header) => {
					header.tables.plant.push(header.tables.plant[0]);
				}),
		],
		[
			"the same care twice on a plant",
			() =>
				forge((header) => {
					header.tables.care.push({ ...header.tables.care[0], id: "care-2" });
				}),
		],
		[
			"a frequency without its unit",
			() =>
				forge((header) => {
					header.tables.care[0].frequency_unit = null;
				}),
		],
		[
			"a period without its end",
			() =>
				forge((header) => {
					header.tables.care[0].period_start_month = 3;
				}),
		],
		[
			"a header longer than the file",
			() => {
				const bytes = encode({}, new Uint8Array());
				new DataView(bytes.buffer).setUint32(6, 1_000_000);
				mockFiles.set(BACKUP_PATH, bytes);
			},
		],
		[
			"a photo name leaving the photos folder",
			() =>
				forge((header) => {
					header.photos[0].name = "../zamana.db";
				}),
		],
		[
			"a photo listed twice",
			() =>
				forge(
					(header) => {
						header.photos.push(header.photos[0]);
					},
					new Uint8Array([...PLANT_BYTES, ...ENTRY_BYTES, ...PLANT_BYTES]),
				),
		],
	])("rejects %s as invalid", async (_case, prepare) => {
		await prepare();
		expect(await rejectionOf()).toBe("invalid");
	});

	it("asks for an update to read a backup of a newer app", async () => {
		await forge((header) => {
			header.schemaVersion = MIGRATIONS.length + 1;
		});
		expect(await rejectionOf()).toBe("tooNew");

		await forge((header) => {
			header.format = 2;
		});
		expect(await rejectionOf()).toBe("tooNew");
	});
});

describe("restoreBackup", () => {
	it("replaces the garden on the phone with the one of the backup", async () => {
		const { expected } = await exportGarden();
		seedOtherGarden();

		const { plants, cares, history, user } = await restorePicked();

		expect(allRows()).toEqual(expected);
		expect(mockFiles.get(photoPath(PLANT_PHOTO))).toEqual(PLANT_BYTES);
		expect(mockFiles.get(photoPath(ENTRY_PHOTO))).toEqual(ENTRY_BYTES);
		expect(mockFiles.has(photoPath(OLD_PHOTO))).toBe(false);
		expect(plants.getState().plants.map((plant) => plant.id)).toEqual([
			"plant-1",
		]);
		expect(cares.getState().cares.map((care) => care.id)).toEqual(["care-1"]);
		expect(history.getState().entries.map((entry) => entry.id)).toEqual([
			"entry-1",
		]);
		expect(user.getState().name).toBe("Pierre");
	});

	it("only writes the photos a row uses", async () => {
		await forge(
			(header) => {
				header.photos.push({ name: OLD_PHOTO, size: OLD_BYTES.length });
			},
			new Uint8Array([...PLANT_BYTES, ...ENTRY_BYTES, ...OLD_BYTES]),
		);

		await restorePicked();

		expect(mockFiles.has(photoPath(OLD_PHOTO))).toBe(false);
		expect(mockFiles.get(photoPath(PLANT_PHOTO))).toEqual(PLANT_BYTES);
	});

	it("drops the photo of a row, and its credit, when the backup lacks it", async () => {
		await forge((header) => {
			header.photos = header.photos.slice(1);
			header.tables.plant[0].photo_credit = "iNaturalist";
		}, ENTRY_BYTES);

		await restorePicked();

		expect(rowsOf("plant")).toEqual([
			expect.objectContaining({
				id: "plant-1",
				photo: null,
				photo_credit: null,
			}),
		]);
	});

	it("restores a PNG photo, like one downloaded from the encyclopedia", async () => {
		const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]);
		await forge(() => {}, new Uint8Array([...png, ...ENTRY_BYTES]));

		await restorePicked();

		expect(mockFiles.get(photoPath(PLANT_PHOTO))).toEqual(png);
	});

	it("replaces a leftover photo that no plant of the phone uses, like one cut by a killed import", async () => {
		await exportGarden();
		mockFiles.set(photoPath(PLANT_PHOTO), jpeg());

		await restorePicked();

		expect(mockFiles.get(photoPath(PLANT_PHOTO))).toEqual(PLANT_BYTES);
	});

	it("writes a photo of the phone's garden that is missing from the phone", async () => {
		await exportGarden();
		insertPlant("mine", PLANT_PHOTO);

		await restorePicked();

		expect(mockFiles.get(photoPath(PLANT_PHOTO))).toEqual(PLANT_BYTES);
	});

	it("refuses a file changed since it was read, like one synced meanwhile", async () => {
		await exportGarden();
		const { backup, File } = load();
		const file = new File(BACKUP_PATH);
		const read = await backup.readBackup(file);
		await forge((header) => {
			header.tables.plant[0].name = "Changed";
		});
		seedOtherGarden();
		const before = allRows();

		await expect(backup.restoreBackup(file, read)).rejects.toThrow(
			backup.BackupError,
		);

		expect(allRows()).toEqual(before);
	});

	it("reads a backup of an older app, before the photo credits", async () => {
		await forge((header) => {
			header.schemaVersion = 0;
			for (const plant of header.tables.plant) delete plant.photo_credit;
		});

		await restorePicked();

		expect(rowsOf("plant")).toEqual([
			expect.objectContaining({ id: "plant-1", photo_credit: null }),
		]);
	});

	it("leaves the garden untouched when a photo is not an image", async () => {
		await forge(() => {}, new Uint8Array([...PLANT_BYTES, 0x00, 0x01]));
		seedOtherGarden();
		const before = allRows();

		await expect(restorePicked()).rejects.toThrow();

		expect(allRows()).toEqual(before);
		expect(mockFiles.has(photoPath(PLANT_PHOTO))).toBe(false);
		expect(mockFiles.get(photoPath(OLD_PHOTO))).toEqual(OLD_BYTES);
	});

	it("leaves the garden and its photos untouched when the database fails", async () => {
		await exportGarden();
		seedOtherGarden();
		// A plant of the phone uses the same photo, like on the phone that made the backup
		insertPlant("mine", PLANT_PHOTO);
		mockFiles.set(photoPath(PLANT_PHOTO), PLANT_BYTES);
		const before = allRows();
		const modules = load();
		const runAsync = modules.database.runAsync.bind(modules.database);
		jest
			.spyOn(modules.database, "runAsync")
			.mockImplementation(((sql: string, ...params: never[]) =>
				sql.startsWith("INSERT INTO care ")
					? Promise.reject(new Error("disk full"))
					: runAsync(sql, ...params)) as typeof runAsync);
		const file = new modules.File(BACKUP_PATH);

		await expect(
			modules.backup.restoreBackup(file, await modules.backup.readBackup(file)),
		).rejects.toThrow("disk full");

		expect(allRows()).toEqual(before);
		expect(mockFiles.has(photoPath(OLD_PHOTO))).toBe(true);
		expect(mockFiles.has(photoPath(PLANT_PHOTO))).toBe(true);
		expect(mockFiles.has(photoPath(ENTRY_PHOTO))).toBe(false);
	});
});
