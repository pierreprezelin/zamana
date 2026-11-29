import type { Locale } from "@/i18n";
import careEn from "./en/care.png";
import knowledgeEn from "./en/knowledge.png";
import gardenEn from "./en/garden.png";
import plantEn from "./en/plant.png";
import weatherEn from "./en/weather.png";
import careFr from "./fr/care.png";
import knowledgeFr from "./fr/knowledge.png";
import gardenFr from "./fr/garden.png";
import plantFr from "./fr/plant.png";
import weatherFr from "./fr/weather.png";

export const screens = {
	fr: { care: careFr, knowledge: knowledgeFr, garden: gardenFr, plant: plantFr, weather: weatherFr },
	en: { care: careEn, knowledge: knowledgeEn, garden: gardenEn, plant: plantEn, weather: weatherEn },
} satisfies Record<Locale, Record<string, ImageMetadata>>;
