import type { Locale } from "@/i18n";
import careEn from "./en/care.png";
import knowledgeEn from "./en/knowledge.png";
import gardenEn from "./en/garden.png";
import todayEn from "./en/today.png";
import weatherEn from "./en/weather.png";
import careFr from "./fr/care.png";
import knowledgeFr from "./fr/knowledge.png";
import gardenFr from "./fr/garden.png";
import todayFr from "./fr/today.png";
import weatherFr from "./fr/weather.png";

export const screens = {
	fr: { care: careFr, knowledge: knowledgeFr, garden: gardenFr, today: todayFr, weather: weatherFr },
	en: { care: careEn, knowledge: knowledgeEn, garden: gardenEn, today: todayEn, weather: weatherEn },
} satisfies Record<Locale, Record<string, ImageMetadata>>;
