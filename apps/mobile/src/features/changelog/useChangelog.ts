import { nativeApplicationVersion, nativeBuildVersion } from "expo-application";
import { useEffect } from "react";
import { articlesAvailability } from "@/features/articles/useArticleStore";
import type { Release } from "@/features/changelog/changelog";
import { useChangelogStore } from "@/features/changelog/useChangelogStore";
import type { Language } from "@/features/language/useLanguageStore";
import { locale } from "@/utils/i18n";

const NO_RELEASES: Release[] = [];
// The betas share their version, only the build number tells them apart
const BUILD = `${nativeApplicationVersion ?? "dev"} (${nativeBuildVersion ?? "dev"})`;

export const useChangelog = () => {
	const language = locale() as Language;
	const releases = useChangelogStore(
		(state) => state.releases[language] ?? NO_RELEASES,
	);
	const status = useChangelogStore((state) => state.status[language]);
	const fetched = useChangelogStore((state) => !!state.builds[language]);
	const loadIfNeeded = useChangelogStore((state) => state.loadIfNeeded);
	const retry = useChangelogStore((state) => state.retry);

	useEffect(() => {
		loadIfNeeded(language, BUILD);
	}, [loadIfNeeded, language]);

	return {
		releases,
		availability: articlesAvailability(releases, status, fetched),
		retry: () => retry(language, BUILD),
	};
};
