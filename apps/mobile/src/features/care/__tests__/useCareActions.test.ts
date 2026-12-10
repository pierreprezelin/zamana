import Toast from "react-native-toast-message";
import type { Care, CareLog } from "@/features/care/careTypes";
import type { Plant } from "@/features/plants/plantSchema";
import { errorFeedback, successFeedback } from "@/utils/haptics";

const mockStore = {
	markDone: jest.fn((_id: string) => Promise.resolve(true)),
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

const care = {
	id: "care-1",
	type: "watering",
	frequency: { amount: 1, unit: "week" },
	period: null,
	lastDoneAt: "2026-11-01",
	reminder: true,
} as unknown as Care;
const plant = { id: "plant-1", watering: 2 } as unknown as Plant;
const log = { id: "log-1", type: "watering" } as unknown as CareLog;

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

		afterEach(() =>
			mockStore.markDone.mockImplementation((_id: string) =>
				Promise.resolve(true),
			),
		);

		it("marks each care done one after the other, in order", async () => {
			const started: string[] = [];
			let running = 0;
			mockStore.markDone.mockImplementation(async (id: string) => {
				expect(running).toBe(0);
				running++;
				started.push(id);
				await Promise.resolve();
				running--;
				return true;
			});

			expect(await useCareActions().doneAll(cares)).toBe(3);
			expect(started).toEqual(["care-1", "care-2", "care-3"]);
		});

		it("confirms the batch with one feedback and one toast", async () => {
			await useCareActions().doneAll(cares);
			expect(successFeedback).toHaveBeenCalledTimes(1);
			expect(Toast.show).toHaveBeenCalledTimes(1);
			expect(Toast.show).toHaveBeenCalledWith(
				expect.objectContaining({
					type: "success",
					text1: "Arrosage : 3 plantes faites",
				}),
			);
		});

		// One toast at a time: the error follows the success once it hides
		it("goes on after a failed care, then tells about both", async () => {
			mockStore.markDone
				.mockResolvedValueOnce(true)
				.mockRejectedValueOnce(new Error("db"));

			expect(await useCareActions().doneAll(cares)).toBe(2);
			expect(mockStore.markDone).toHaveBeenCalledTimes(3);
			expect(successFeedback).toHaveBeenCalledTimes(1);
			expect(Toast.show).toHaveBeenCalledTimes(1);
			const success = jest.mocked(Toast.show).mock.calls[0]?.[0];
			expect(success).toMatchObject({
				type: "success",
				text1: "Arrosage : 2 plantes faites",
			});
			expect(errorFeedback).not.toHaveBeenCalled();

			success?.onHide?.();
			expect(errorFeedback).toHaveBeenCalledTimes(1);
			expect(Toast.show).toHaveBeenLastCalledWith({
				type: "error",
				text1: "1 soin n'a pas pu être fait, réessayez",
			});
		});

		it("leaves a care already done out of the count", async () => {
			mockStore.markDone
				.mockResolvedValueOnce(true)
				.mockResolvedValueOnce(false);

			expect(await useCareActions().doneAll(cares)).toBe(2);
			expect(Toast.show).toHaveBeenCalledWith(
				expect.objectContaining({ text1: "Arrosage : 2 plantes faites" }),
			);
		});

		it("only signals the error when every care failed", async () => {
			mockStore.markDone.mockRejectedValue(new Error("db"));

			expect(await useCareActions().doneAll(cares)).toBe(0);
			expect(successFeedback).not.toHaveBeenCalled();
			expect(Toast.show).toHaveBeenCalledTimes(1);
			expect(Toast.show).toHaveBeenCalledWith(
				expect.objectContaining({ type: "error" }),
			);
		});

		it("does nothing without any care", async () => {
			expect(await useCareActions().doneAll([])).toBe(0);
			expect(mockStore.markDone).not.toHaveBeenCalled();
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
