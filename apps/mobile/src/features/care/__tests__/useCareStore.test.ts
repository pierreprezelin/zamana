const mockQueries: string[] = [];
const mockTransactions = { count: 0 };
let mockUuid = 0;

jest.mock("expo-crypto", () => ({ randomUUID: () => `id-${++mockUuid}` }));

jest.mock("@/utils/database", () => ({
	database: {
		getAllSync: () => [],
		runAsync: async (sql: string, ...params: unknown[]) => {
			if (sql.includes("INTO care_log") && params.includes("broken-plant"))
				throw new Error("db");
			mockQueries.push(sql.trim().split(/\s+/).slice(0, 3).join(" "));
			return { changes: params.includes("gone-log") ? 0 : 1 };
		},
		withTransactionAsync: async (task: () => Promise<void>) => {
			mockTransactions.count++;
			return task();
		},
	},
}));

const { useCareStore } =
	require("@/features/care/useCareStore") as typeof import("@/features/care/useCareStore");

const state = () => useCareStore.getState();
const careOf = (id: string) => state().cares.find((care) => care.id === id);

const fertilizing = {
	type: "fertilizing" as const,
	frequency: { amount: 4, unit: "week" as const },
	period: null,
	lastDoneAt: "2026-06-01",
	reminder: true,
};

describe("useCareStore", () => {
	beforeEach(() => {
		jest.useFakeTimers().setSystemTime(new Date(2026, 5, 10, 9, 42));
		useCareStore.setState({ cares: [], logs: [] });
		mockQueries.length = 0;
	});

	afterEach(() => jest.useRealTimers());

	it("tracks watering from today", async () => {
		const id = await state().trackWatering("plant-1");
		expect(careOf(id)).toEqual({
			id,
			plantId: "plant-1",
			type: "watering",
			frequency: null,
			period: null,
			lastDoneAt: null,
			startedAt: "2026-06-10",
			snoozedUntil: null,
			reminder: true,
		});
	});

	it("configures and edits a care", async () => {
		const id = await state().createCare("plant-1", fertilizing);
		expect(careOf(id)).toMatchObject({
			...fertilizing,
			startedAt: "2026-06-10",
		});

		const edited = {
			...fertilizing,
			frequency: { amount: 2, unit: "month" as const },
			period: { startMonth: 3, endMonth: 10 },
			lastDoneAt: "2026-06-05",
			reminder: false,
		};
		await state().updateCare(id, edited);
		expect(careOf(id)).toMatchObject(edited);
	});

	it("switches reminders on and off", async () => {
		const id = await state().createCare("plant-1", fertilizing);
		await state().setReminder(id, false);
		expect(careOf(id)?.reminder).toBe(false);
	});

	it("logs a done care and clears its snooze", async () => {
		const id = await state().createCare("plant-1", fertilizing);
		await state().skipCare(id, "2026-06-12");
		await state().markDone(id);

		expect(careOf(id)).toMatchObject({
			lastDoneAt: "2026-06-10",
			snoozedUntil: null,
		});
		expect(state().logs.at(-1)).toMatchObject({
			plantId: "plant-1",
			type: "fertilizing",
			outcome: "done",
			date: "2026-06-10",
			previousLastDoneAt: "2026-06-01",
			previousSnoozedUntil: "2026-06-12",
		});
	});

	it("snoozes a care without changing its last time", async () => {
		const id = await state().createCare("plant-1", fertilizing);
		await state().skipCare(id, "2026-06-12");

		expect(careOf(id)).toMatchObject({
			lastDoneAt: "2026-06-01",
			snoozedUntil: "2026-06-12",
		});
		expect(state().logs.at(-1)?.outcome).toBe("skipped");
	});

	it("undoes an action back to the previous state", async () => {
		const id = await state().createCare("plant-1", fertilizing);
		await state().markDone(id);
		const log = state().logs.at(-1);
		if (!log) throw new Error("No log");

		await state().undo(log);

		expect(careOf(id)).toMatchObject({
			lastDoneAt: "2026-06-01",
			snoozedUntil: null,
		});
		expect(state().logs).toEqual([]);
	});

	it("undoes an action of a past day, missing from today's logs", async () => {
		const id = await state().createCare("plant-1", {
			...fertilizing,
			lastDoneAt: "2026-06-08",
		});
		mockQueries.length = 0;

		await state().undo({
			id: "past-log",
			plantId: "plant-1",
			type: "fertilizing",
			outcome: "done",
			date: "2026-06-08",
			createdAt: "2026-06-08T07:00:00.000Z",
			previousLastDoneAt: "2026-05-10",
			previousSnoozedUntil: null,
		});

		expect(mockQueries).toEqual(["DELETE FROM care_log", "UPDATE care SET"]);
		expect(careOf(id)).toMatchObject({
			lastDoneAt: "2026-05-10",
			snoozedUntil: null,
		});
	});

	it("ignores an undo of a log already gone, so a stale one cannot roll back the care", async () => {
		const id = await state().createCare("plant-1", fertilizing);
		await state().markDone(id);
		const log = state().logs.at(-1);
		if (!log) throw new Error("No log");

		await state().undo({ ...log, id: "gone-log" });

		expect(careOf(id)).toMatchObject({ lastDoneAt: "2026-06-10" });
		expect(mockQueries.at(-1)).toBe("DELETE FROM care_log");
	});

	it("stops a care", async () => {
		const id = await state().createCare("plant-1", fertilizing);
		await state().stopCare(id);

		expect(careOf(id)).toBeUndefined();
	});

	it("forgets everything about a deleted plant", async () => {
		const id = await state().createCare("plant-1", fertilizing);
		await state().markDone(id);
		await state().createCare("plant-2", fertilizing);

		state().forgetPlant("plant-1");

		expect(state().cares.map((care) => care.plantId)).toEqual(["plant-2"]);
		expect(state().logs).toEqual([]);
	});

	it("ignores a second tap while the first one is saving", async () => {
		const id = await state().createCare("plant-1", fertilizing);
		expect(
			await Promise.all([state().markDone(id), state().markDone(id)]),
		).toEqual([true, false]);

		expect(state().logs).toHaveLength(1);
	});

	it("drops today's log of a stopped care, so undo cannot touch its successor", async () => {
		const id = await state().createCare("plant-1", fertilizing);
		await state().markDone(id);
		await state().stopCare(id);

		expect(state().logs).toEqual([]);
	});

	it("marks several cares done in one transaction and one store update", async () => {
		const ids = await Promise.all(
			["plant-1", "plant-2", "plant-3"].map((plant) =>
				state().createCare(plant, fertilizing),
			),
		);
		await state().markDone(ids[0] as string);
		mockTransactions.count = 0;
		const updates = jest.fn();
		const unsubscribe = useCareStore.subscribe(updates);

		expect(await state().markAllDone(ids)).toBe(2);
		unsubscribe();

		expect(updates).toHaveBeenCalledTimes(1);
		expect(mockTransactions.count).toBe(1);
		expect(state().logs).toHaveLength(3);
		for (const id of ids) expect(careOf(id)?.lastDoneAt).toBe("2026-06-10");
	});

	it("leaves a care still saving out of a batch", async () => {
		const swiped = await state().createCare("plant-1", fertilizing);
		const other = await state().createCare("plant-2", fertilizing);

		const [single, batch] = await Promise.all([
			state().markDone(swiped),
			state().markAllDone([swiped, other]),
		]);

		expect(single).toBe(true);
		expect(batch).toBe(1);
		expect(state().logs).toHaveLength(2);
	});

	it("leaves every care as it was when one of a batch fails", async () => {
		const id = await state().createCare("plant-1", fertilizing);
		const broken = await state().createCare("broken-plant", fertilizing);

		await expect(state().markAllDone([id, broken])).rejects.toThrow("db");

		expect(state().logs).toEqual([]);
		expect(careOf(id)?.lastDoneAt).toBe("2026-06-01");
		expect(await state().markDone(id)).toBe(true);
	});

	it("marks a care done only once a day", async () => {
		const id = await state().createCare("plant-1", fertilizing);
		expect(await state().markDone(id)).toBe(true);
		expect(await state().markDone(id)).toBe(false);

		expect(state().logs).toHaveLength(1);
	});
});
