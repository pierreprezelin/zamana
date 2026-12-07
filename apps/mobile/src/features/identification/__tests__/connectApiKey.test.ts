import {
	checkApiKey,
	connectApiKey,
} from "@/features/identification/connectApiKey";
import {
	fetchDailyQuota,
	PlantNetError,
} from "@/features/identification/plantnet";
import { usePlantNetStore } from "@/features/identification/usePlantNetStore";

jest.mock("@/features/identification/plantnet", () => ({
	...jest.requireActual("@/features/identification/plantnet"),
	fetchDailyQuota: jest.fn(),
}));

const API_KEY = "2b10fakefakefakefakefake";
const quota = { day: "2026-12-02", count: 3, total: 500, remaining: 497 };
const fetchQuota = fetchDailyQuota as jest.Mock;

beforeEach(async () => {
	fetchQuota.mockReset();
	await usePlantNetStore.getState().clearApiKey();
});

describe("connectApiKey", () => {
	it("saves the key and its quota once Pl@ntNet accepts it", async () => {
		fetchQuota.mockResolvedValue(quota);

		expect(await connectApiKey(` ${API_KEY} `)).toBe("saved");

		expect(fetchQuota).toHaveBeenCalledWith(API_KEY);
		expect(usePlantNetStore.getState()).toMatchObject({
			apiKey: API_KEY,
			quota,
		});
	});

	it("keeps no key while Pl@ntNet has not answered", async () => {
		let accept!: (value: typeof quota) => void;
		fetchQuota.mockReturnValue(
			new Promise((resolve) => {
				accept = resolve;
			}),
		);

		const connecting = connectApiKey(API_KEY);
		expect(usePlantNetStore.getState().apiKey).toBeNull();

		accept(quota);
		await connecting;
		expect(usePlantNetStore.getState().apiKey).toBe(API_KEY);
	});

	it("refuses a badly formed key without asking Pl@ntNet", async () => {
		expect(await connectApiKey("not a key")).toBe("invalid");

		expect(fetchQuota).not.toHaveBeenCalled();
	});

	it.each([
		["invalidKey", "invalidKey"],
		["offline", "offline"],
		["unknown", "unknown"],
		["notFound", "unknown"],
	] as const)("does not save a key failing with %s", async (kind, result) => {
		fetchQuota.mockRejectedValue(new PlantNetError(kind));

		expect(await connectApiKey(API_KEY)).toBe(result);

		expect(usePlantNetStore.getState().apiKey).toBeNull();
	});

	// Pl@ntNet only counts the quota of a key it knows
	it("saves a key whose daily quota is used up, and tells so", async () => {
		fetchQuota.mockRejectedValue(new PlantNetError("quotaExceeded"));

		expect(await connectApiKey(API_KEY)).toBe("quotaExceeded");

		expect(usePlantNetStore.getState()).toMatchObject({
			apiKey: API_KEY,
			quota: { remaining: 0 },
		});
	});

	it("treats an unexpected error as unknown", async () => {
		fetchQuota.mockRejectedValue(new Error("boom"));

		expect(await connectApiKey(API_KEY)).toBe("unknown");
	});
});

describe("checkApiKey", () => {
	it("gives the quota of a key Pl@ntNet accepts", async () => {
		fetchQuota.mockResolvedValue(quota);

		expect(await checkApiKey(API_KEY)).toEqual({ status: "valid", quota });
	});

	// Pl@ntNet only counts the quota of a key it knows
	it("accepts a key whose daily quota is used up, without a quota", async () => {
		fetchQuota.mockRejectedValue(new PlantNetError("quotaExceeded"));

		expect(await checkApiKey(API_KEY)).toEqual({
			status: "valid",
			quota: null,
		});
	});

	it.each([
		[new PlantNetError("invalidKey"), "invalidKey"],
		[new PlantNetError("offline"), "offline"],
		[new PlantNetError("notFound"), "unknown"],
		[new Error("boom"), "unknown"],
	])("tells why a key fails with %s", async (error, status) => {
		fetchQuota.mockRejectedValue(error);

		expect(await checkApiKey(API_KEY)).toEqual({ status });
	});

	it("keeps nothing itself", async () => {
		fetchQuota.mockResolvedValue(quota);

		await checkApiKey(API_KEY);

		expect(usePlantNetStore.getState().quota).toBeNull();
	});
});
