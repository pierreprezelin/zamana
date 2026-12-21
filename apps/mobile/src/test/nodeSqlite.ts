type SqliteParam = string | number | boolean | null | undefined;

// The part of node:sqlite used here, the app types leaving Node out
export type NodeDatabase = {
	exec: (sql: string) => void;
	prepare: (sql: string) => {
		run: (...params: unknown[]) => unknown;
		get: (...params: unknown[]) => unknown;
		all: (...params: unknown[]) => unknown[];
	};
};

export const openNodeSqlite = () => {
	const { DatabaseSync } = require("node:sqlite") as {
		DatabaseSync: new (path: string) => NodeDatabase;
	};
	return new DatabaseSync(":memory:");
};

const toSqlite = (params: SqliteParam[]) =>
	params.map((param) =>
		typeof param === "boolean" ? Number(param) : (param ?? null),
	);

// The real SQLite of Node behind the expo-sqlite calls the app makes: the
// schema, its constraints, the migrations and the rollbacks run as on the phone
export const expoSqliteOn = (sqlite: () => NodeDatabase) => {
	const inTransactionSync = (task: () => void) => {
		sqlite().exec("BEGIN");
		try {
			task();
			sqlite().exec("COMMIT");
		} catch (error) {
			sqlite().exec("ROLLBACK");
			throw error;
		}
	};
	const inTransaction = async (task: () => Promise<void> | void) => {
		sqlite().exec("BEGIN");
		try {
			await task();
			sqlite().exec("COMMIT");
		} catch (error) {
			sqlite().exec("ROLLBACK");
			throw error;
		}
	};
	return {
		openDatabaseSync: () => ({
			execSync: (sql: string) => sqlite().exec(sql),
			getFirstSync: (sql: string, ...params: SqliteParam[]) =>
				sqlite()
					.prepare(sql)
					.get(...toSqlite(params)) ?? null,
			getAllSync: (sql: string, ...params: SqliteParam[]) =>
				sqlite()
					.prepare(sql)
					.all(...toSqlite(params)),
			getAllAsync: async (sql: string, ...params: SqliteParam[]) =>
				sqlite()
					.prepare(sql)
					.all(...toSqlite(params)),
			runAsync: async (sql: string, ...params: SqliteParam[]) =>
				sqlite()
					.prepare(sql)
					.run(...toSqlite(params)),
			withTransactionAsync: inTransaction,
			withTransactionSync: inTransactionSync,
		}),
	};
};
