import { act, renderHook } from "@testing-library/react-native";
import type { Release } from "@/features/changelog/changelog";
import { useChangelog } from "@/features/changelog/useChangelog";
import { useChangelogStore } from "@/features/changelog/useChangelogStore";

jest.mock("expo-application", () => ({
	nativeApplicationVersion: "1.0.0",
	nativeBuildVersion: "7",
}));
jest.mock("@/utils/i18n", () => ({ locale: () => "fr" }));

const release: Release = {
	version: "1.0.0-beta.6",
	date: "2026-12-08",
	body: "### 💅 Améliorations",
};

const loadIfNeeded = jest.fn(async () => {});
const retry = jest.fn(async () => {});

beforeEach(() => {
	loadIfNeeded.mockClear();
	retry.mockClear();
	useChangelogStore.setState({
		releases: {},
		builds: {},
		status: {},
		loadIfNeeded,
		retry,
	});
});

describe("useChangelog", () => {
	it("loads the changelog of the app language for the installed build", async () => {
		await renderHook(() => useChangelog());

		expect(loadIfNeeded).toHaveBeenCalledWith("fr", "1.0.0 (7)");
	});

	it("gives the saved releases of the app language", async () => {
		useChangelogStore.setState({
			releases: { fr: [release] },
			builds: { fr: "1.0.0 (7)" },
		});

		const { result } = await renderHook(() => useChangelog());

		expect(result.current.releases).toEqual([release]);
		expect(result.current.availability).toBe("ready");
	});

	it("retries for the installed build", async () => {
		const { result } = await renderHook(() => useChangelog());

		await act(() => result.current.retry());

		expect(retry).toHaveBeenCalledWith("fr", "1.0.0 (7)");
	});
});
