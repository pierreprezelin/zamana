import { MIGRATIONS, migrate } from "@/utils/migrations";

const fakeDatabase = (version: number) => {
	const executed: string[] = [];
	return {
		executed,
		getFirstSync: () => ({ user_version: version }),
		execSync: (sql: string) => {
			executed.push(sql);
		},
		withTransactionSync: (task: () => void) => task(),
	};
};

const shippedMigrations = [...MIGRATIONS];

beforeEach(() => MIGRATIONS.splice(0, MIGRATIONS.length, "FIRST", "SECOND"));
afterAll(() => MIGRATIONS.splice(0, MIGRATIONS.length, ...shippedMigrations));

describe("migrate", () => {
	it("brings a new database up to date, step by step", () => {
		const database = fakeDatabase(0);

		migrate(database);

		expect(database.executed).toEqual([
			"FIRST",
			"PRAGMA user_version = 1",
			"SECOND",
			"PRAGMA user_version = 2",
		]);
	});

	it("only runs the migrations a database has not run yet", () => {
		const database = fakeDatabase(1);

		migrate(database);

		expect(database.executed).toEqual(["SECOND", "PRAGMA user_version = 2"]);
	});

	it("leaves an up to date database alone", () => {
		const database = fakeDatabase(2);

		migrate(database);

		expect(database.executed).toEqual([]);
	});
});
