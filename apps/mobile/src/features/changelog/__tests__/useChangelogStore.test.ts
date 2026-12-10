import { Storage } from "expo-sqlite/kv-store";
import type { Release } from "@/features/changelog/changelog";
import { fetchChangelog } from "@/features/changelog/fetchChangelog";

jest.mock("@/features/changelog/fetchChangelog", () => ({
	fetchChangelog: jest.fn(),
}));

const { useChangelogStore } =
	require("@/features/changelog/useChangelogStore") as typeof import("@/features/changelog/useChangelogStore");

const release: Release = {
	version: "1.0.0-beta.6",
	date: "2026-12-08",
	body: "## 💅 Improvements",
};
const newerRelease: Release = { ...release, version: "1.0.0" };

beforeEach(() => {
	jest.mocked(fetchChangelog).mockReset();
	useChangelogStore.setState({ releases: {}, builds: {}, status: {} });
});

describe("useChangelogStore", () => {
	it("saves the changelog of a language with the build it was fetched for", async () => {
		jest.mocked(fetchChangelog).mockResolvedValue([release]);

		await useChangelogStore.getState().loadIfNeeded("fr", "1.0.0 (6)");

		const state = useChangelogStore.getState();
		expect(fetchChangelog).toHaveBeenCalledWith("fr");
		expect(state.releases.fr).toEqual([release]);
		expect(state.builds.fr).toBe("1.0.0 (6)");
		expect(state.status.fr).toBe("idle");
		expect(Storage.getItemSync("changelog")).toContain("1.0.0-beta.6");
	});

	it("doesn't fetch again for the same build", async () => {
		useChangelogStore.setState({
			releases: { fr: [release] },
			builds: { fr: "1.0.0 (6)" },
		});

		await useChangelogStore.getState().loadIfNeeded("fr", "1.0.0 (6)");

		expect(fetchChangelog).not.toHaveBeenCalled();
	});

	it("fetches again once the app is updated", async () => {
		useChangelogStore.setState({
			releases: { fr: [release] },
			builds: { fr: "1.0.0 (6)" },
		});
		jest.mocked(fetchChangelog).mockResolvedValue([newerRelease, release]);

		await useChangelogStore.getState().loadIfNeeded("fr", "1.0.0 (7)");

		const state = useChangelogStore.getState();
		expect(state.releases.fr).toEqual([newerRelease, release]);
		expect(state.builds.fr).toBe("1.0.0 (7)");
	});

	it("keeps the saved changelog, and its build, when the site can't be reached", async () => {
		useChangelogStore.setState({
			releases: { fr: [release] },
			builds: { fr: "1.0.0 (6)" },
		});
		jest.mocked(fetchChangelog).mockRejectedValue(new Error("offline"));

		await useChangelogStore.getState().loadIfNeeded("fr", "1.0.0 (7)");

		const state = useChangelogStore.getState();
		expect(state.releases.fr).toEqual([release]);
		// Tried again at the next opening
		expect(state.builds.fr).toBe("1.0.0 (6)");
		expect(state.status.fr).toBe("error");
	});

	it("doesn't fetch again while a fetch is running", async () => {
		jest.mocked(fetchChangelog).mockResolvedValue([release]);

		await Promise.all([
			useChangelogStore.getState().loadIfNeeded("fr", "1.0.0 (6)"),
			useChangelogStore.getState().loadIfNeeded("fr", "1.0.0 (6)"),
		]);

		expect(fetchChangelog).toHaveBeenCalledTimes(1);
	});

	it("fetches on retry, even for the same build", async () => {
		useChangelogStore.setState({ builds: { fr: "1.0.0 (6)" } });
		jest.mocked(fetchChangelog).mockResolvedValue([release]);

		await useChangelogStore.getState().retry("fr", "1.0.0 (6)");

		expect(fetchChangelog).toHaveBeenCalledWith("fr");
	});

	it("drops an unreadable saved changelog on launch", () => {
		Storage.setItemSync(
			"changelog",
			JSON.stringify({
				state: {
					releases: { fr: [{ version: "broken" }], en: [release] },
					builds: { fr: "1.0.0 (6)", en: "1.0.0 (6)" },
				},
				version: 0,
			}),
		);

		useChangelogStore.persist.rehydrate();

		const state = useChangelogStore.getState();
		expect(state.releases).toEqual({ en: [release] });
		// Fetched again at the next opening
		expect(state.builds).toEqual({ en: "1.0.0 (6)" });
	});
});
