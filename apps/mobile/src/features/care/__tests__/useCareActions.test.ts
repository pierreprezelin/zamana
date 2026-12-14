import Toast from "react-native-toast-message";
import type { Care, CareLog } from "@/features/care/careTypes";
import type { Plant } from "@/features/plants/plantSchema";
import { errorFeedback, successFeedback } from "@/utils/haptics";

const mockStore = {
	markDone: jest.fn((_id: string) => Promise.resolve(true)),
	markAllDone: jest.fn((ids: string[]) => Promise.resolve(ids.length)),
	skipCare: jest.fn(() => Promise.resolve()),
	undo: jest.fn(() => Promise.resolve()),
	setReminder: jest.fn(() => Promise.resolve()),
};

jest.mock("@/utils/haptics");
jest.mock("react-native-toast-message", () => ({ show: jest.fn() }));
jest.mock("@/features/care/useCareStore", () => ({
	useCareStore: { getState: () => mockStore },
}));
jest.mock("@/features/care/useCarePreferencesStore", () => ({
	useCarePreferencesStore: (select: (state: { climate: string }) => unknown) =>
		select({ climate: "north" }),
}));

const { useCareActions } =
	require("@/features/care/useCareActions") as typeof import("@/features/care/useCareActions");

const care: Care = {
	id: "care-1",
	plantId: "plant-1",
	type: "watering",
	frequency: { amount: 1, unit: "week" },
	period: null,
	lastDoneAt: "2026-11-01",
	startedAt: "2026-01-01",
	snoozedUntil: null,
	reminder: true,
};
const plant: Plant = {
	id: "plant-1",
	photo: null,
	photoCredit: null,
	nickname: null,
	name: "Pilea",
	type: null,
	scientificName: null,
	origin: null,
	acquiredAt: null,
	location: null,
	bornAt: null,
	light: 2,
	watering: 2,
	temperature: 2,
	humidity: 2,
	outdoor: false,
	toxic: false,
	floweringSeasons: [],
	floweringType: null,
	lifespan: null,
	notes: null,
	createdAt: "2026-01-01T08:00:00.000Z",
	updatedAt: "2026-01-01T08:00:00.000Z",
	archivedAt: null,
	archiveReason: null,
};
const log: CareLog = {
	id: "log-1",
	plantId: "plant-1",
	type: "watering",
	outcome: "done",
	date: "2026-06-10",
	createdAt: "2026-06-10T08:00:00.000Z",
	previousLastDoneAt: "2026-06-03",
	previousSnoozedUntil: null,
};

beforeEach(() => {
	jest.clearAllMocks();
	jest.useFakeTimers({ now: new Date(2026, 5, 10, 12, 0) });
});
afterEach(() => jest.useRealTimers());

describe("useCareActions", () => {
	it("confirms a care done with the success feedback", async () => {
		await useCareActions().done(care);
		expect(mockStore.markDone).toHaveBeenCalledWith("care-1");
		expect(successFeedback).toHaveBeenCalled();
		expect(errorFeedback).not.toHaveBeenCalled();
	});

	it("signals a failed care with the error feedback and toast", async () => {
		mockStore.markDone.mockRejectedValueOnce(new Error("db"));
		expect(await useCareActions().done(care)).toBe(false);
		expect(errorFeedback).toHaveBeenCalled();
		expect(Toast.show).toHaveBeenCalledWith(
			expect.objectContaining({ type: "error" }),
		);
		expect(successFeedback).not.toHaveBeenCalled();
	});

	it("confirms nothing when the care was not logged, like on a second tap", async () => {
		mockStore.markDone.mockResolvedValueOnce(false);
		expect(await useCareActions().done(care)).toBe(false);

		mockStore.markDone.mockResolvedValueOnce(false);
		await useCareActions().doneEarly(care, plant, "2026-06-10");

		expect(successFeedback).not.toHaveBeenCalled();
		expect(Toast.show).not.toHaveBeenCalled();
	});

	it("tells when a care done ahead of time is next due, once it went through", async () => {
		await useCareActions().doneEarly(care, plant, "2026-06-10");
		expect(mockStore.markDone).toHaveBeenCalledWith("care-1");
		// Level 2 in a northern June: watered every 7 days
		expect(Toast.show).toHaveBeenCalledWith(
			expect.objectContaining({
				type: "success",
				text1: "Arrosage noté, prochain soin dans 7 jours",
			}),
		);

		jest.mocked(Toast.show).mockClear();
		mockStore.markDone.mockRejectedValueOnce(new Error("db"));
		await useCareActions().doneEarly(care, plant, "2026-06-10");
		expect(Toast.show).not.toHaveBeenCalledWith(
			expect.objectContaining({ type: "success" }),
		);
	});

	it("asks a skipped care again after a quarter of the plant's watering interval", async () => {
		await useCareActions().skip(care, plant);

		// Level 2 in a northern June: watered every 7 days, asked again in 2
		expect(mockStore.skipCare).toHaveBeenCalledWith("care-1", "2026-06-12");
		expect(successFeedback).not.toHaveBeenCalled();
	});

	describe("doneAll", () => {
		const cares = ["care-1", "care-2", "care-3"].map((id) => ({
			...care,
			id,
		}));

		it("marks every care done at once, then confirms with one feedback and one toast", async () => {
			expect(await useCareActions().doneAll(cares)).toBe(3);
			expect(mockStore.markAllDone).toHaveBeenCalledWith([
				"care-1",
				"care-2",
				"care-3",
			]);
			expect(successFeedback).toHaveBeenCalledTimes(1);
			expect(Toast.show).toHaveBeenCalledTimes(1);
			expect(Toast.show).toHaveBeenCalledWith(
				expect.objectContaining({
					type: "success",
					text1: "Arrosage : 3 plantes faites",
				}),
			);
		});

		it("leaves a care already done out of the count", async () => {
			mockStore.markAllDone.mockResolvedValueOnce(2);

			expect(await useCareActions().doneAll(cares)).toBe(2);
			expect(Toast.show).toHaveBeenCalledWith(
				expect.objectContaining({ text1: "Arrosage : 2 plantes faites" }),
			);
		});

		it("only signals the error when the batch failed", async () => {
			mockStore.markAllDone.mockRejectedValueOnce(new Error("db"));

			expect(await useCareActions().doneAll(cares)).toBe(0);
			expect(successFeedback).not.toHaveBeenCalled();
			expect(Toast.show).toHaveBeenCalledTimes(1);
			expect(Toast.show).toHaveBeenCalledWith(
				expect.objectContaining({ type: "error" }),
			);
		});

		it("does nothing without any care", async () => {
			expect(await useCareActions().doneAll([])).toBe(0);
			expect(mockStore.markAllDone).not.toHaveBeenCalled();
			expect(Toast.show).not.toHaveBeenCalled();
		});
	});

	it("confirms an undo with a toast only once it went through", async () => {
		await useCareActions().undo(log);
		expect(Toast.show).toHaveBeenCalledWith(
			expect.objectContaining({ type: "success" }),
		);

		jest.mocked(Toast.show).mockClear();
		mockStore.undo.mockRejectedValueOnce(new Error("db"));
		await useCareActions().undo(log);
		expect(Toast.show).not.toHaveBeenCalledWith(
			expect.objectContaining({ type: "success" }),
		);
	});
});
