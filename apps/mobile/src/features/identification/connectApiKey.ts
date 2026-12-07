import { apiKeySchema } from "@/features/identification/apiKey";
import {
	fetchDailyQuota,
	PlantNetError,
} from "@/features/identification/plantnet";
import type { Quota } from "@/features/identification/quota";
import { usePlantNetStore } from "@/features/identification/usePlantNetStore";

export type KeyCheck =
	| { status: "valid"; quota: Quota | null }
	| { status: "invalidKey" | "offline" | "unknown" };

export type ConnectResult =
	| "saved"
	| "quotaExceeded"
	| "invalid"
	| "invalidKey"
	| "offline"
	| "unknown"
	| "failed";

// A null quota is used up: Pl@ntNet only counts the quota of a key it knows
export const checkApiKey = async (key: string): Promise<KeyCheck> => {
	try {
		return { status: "valid", quota: await fetchDailyQuota(key) };
	} catch (error) {
		const kind = error instanceof PlantNetError ? error.kind : "unknown";
		if (kind === "quotaExceeded") return { status: "valid", quota: null };
		return {
			status: kind === "invalidKey" || kind === "offline" ? kind : "unknown",
		};
	}
};

export const storeQuota = (quota: Quota | null) => {
	const store = usePlantNetStore.getState();
	if (quota) store.setQuota(quota);
	else store.updateRemaining(0, new Date());
};

// Only a key Pl@ntNet accepts is kept, so the screen never shows a key that does not work
export const connectApiKey = async (input: string): Promise<ConnectResult> => {
	const parsed = apiKeySchema.safeParse(input);
	if (!parsed.success) return "invalid";

	const check = await checkApiKey(parsed.data);
	if (check.status !== "valid") return check.status;

	const saved = usePlantNetStore.getState().setApiKey(parsed.data);
	if (saved !== "saved") return saved;
	storeQuota(check.quota);
	return check.quota ? "saved" : "quotaExceeded";
};
