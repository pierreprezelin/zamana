import en from "./en.json";
import fr from "./fr.json";

export type Dictionary = typeof fr;

const dictionaries = { fr, en } satisfies Record<string, Dictionary>;

export type Locale = keyof typeof dictionaries;

export const fallbackLocale: Locale = "en";

export const indexedLocales: Locale[] = ["fr", "en"];

export const getDictionary = (locale: Locale) => dictionaries[locale];

// The page path in each locale, the home page by default
export type LocalePaths = Record<Locale, string>;

export const privacyPaths: LocalePaths = {
	fr: "confidentialite",
	en: "privacy",
};

export const legalNoticePaths: LocalePaths = {
	fr: "mentions-legales",
	en: "legal-notice",
};

export const legalPagePaths = {
	privacy: privacyPaths,
	legalNotice: legalNoticePaths,
};

export const changelogPaths: LocalePaths = {
	fr: "journal-des-modifications",
	en: "changelog",
};
