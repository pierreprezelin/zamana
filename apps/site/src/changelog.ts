import { getCollection } from "astro:content";
import type { Locale } from "@/i18n";
import { byNewest, findDuplicateVersion } from "@/releaseOrder";

export const getChangelog = async (locale: Locale) => {
	const releases = await getCollection("changelog", ({ id }) =>
		id.startsWith(`${locale}/`),
	);
	// A copied file keeping its old version would show the release twice
	const duplicate = findDuplicateVersion(releases);
	if (duplicate) {
		throw new Error(`Release ${duplicate} is declared twice in ${locale}`);
	}
	return releases.sort(byNewest);
};
