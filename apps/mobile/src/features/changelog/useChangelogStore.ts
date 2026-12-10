import { create } from "zustand";
import { persist } from "zustand/middleware";
import { parseChangelog, type Release } from "@/features/changelog/changelog";
import { fetchChangelog } from "@/features/changelog/fetchChangelog";
import type { Language } from "@/features/language/useLanguageStore";
import { syncStorage } from "@/utils/syncStorage";

type FetchStatus = "idle" | "loading" | "error";

type ChangelogState = {
	releases: Partial<Record<Language, Release[]>>;
	// A new build comes with a new release: the changelog is fetched again then, and only then
	builds: Partial<Record<Language, string>>;
	status: Partial<Record<Language, FetchStatus>>;
	loadIfNeeded: (language: Language, build: string) => Promise<void>;
	retry: (language: Language, build: string) => Promise<void>;
};

type SavedChangelog = Pick<ChangelogState, "releases" | "builds">;

const LANGUAGES: Language[] = ["fr", "en"];

const readableList = (releases: unknown) => {
	try {
		return parseChangelog(releases);
	} catch {
		return [];
	}
};

// A language without any readable saved release is dropped, and fetched again
const readableChangelog = (saved: Partial<SavedChangelog> | undefined) => {
	const result: SavedChangelog = { releases: {}, builds: {} };
	for (const language of LANGUAGES) {
		const releases = readableList(saved?.releases?.[language]);
		const build = saved?.builds?.[language];
		if (!releases.length || !build) continue;
		result.releases[language] = releases;
		result.builds[language] = build;
	}
	return result;
};

export const useChangelogStore = create<ChangelogState>()(
	persist(
		(set, get) => ({
			releases: {},
			builds: {},
			status: {},
			retry: async (language, build) => {
				const setStatus = (status: FetchStatus) =>
					set((state) => ({ status: { ...state.status, [language]: status } }));
				setStatus("loading");
				try {
					const releases = await fetchChangelog(language);
					set((state) => ({
						releases: { ...state.releases, [language]: releases },
						builds: { ...state.builds, [language]: build },
						status: { ...state.status, [language]: "idle" },
					}));
				} catch {
					// The saved changelog stays readable offline
					setStatus("error");
				}
			},
			loadIfNeeded: async (language, build) => {
				const { status, builds, retry } = get();
				if (status[language] === "loading" || builds[language] === build)
					return;
				await retry(language, build);
			},
		}),
		{
			name: "changelog",
			storage: syncStorage,
			partialize: ({ releases, builds }) => ({ releases, builds }),
			merge: (persisted, current) => ({
				...current,
				...readableChangelog(persisted as Partial<SavedChangelog>),
			}),
		},
	),
);
