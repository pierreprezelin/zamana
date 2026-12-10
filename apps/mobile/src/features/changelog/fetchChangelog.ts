import { parseChangelog } from "@/features/changelog/changelog";
import type { Language } from "@/features/language/useLanguageStore";
import { getJson } from "@/utils/getJson";

const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL ?? "https://zamana.garden";

export const fetchChangelog = async (language: Language) =>
	parseChangelog(await getJson(`${SITE_URL}/changelog/${language}.json`));
