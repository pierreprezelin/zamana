import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// A translation shares its file name with the original, in the folder of its locale
const articles = defineCollection({
	loader: glob({ pattern: "{fr,en}/*.md", base: "./src/content/articles" }),
	schema: z.object({
		title: z.string(),
		category: z.enum([
			"basics",
			"watering",
			"light",
			"seasons",
			"propagation",
			"health",
		]),
	}),
});

// One file per release and locale: the English one is the text of the GitHub release
const changelog = defineCollection({
	loader: glob({ pattern: "{fr,en}/*.md", base: "./src/content/changelog" }),
	schema: z.object({
		// Not taken from the file name: the loader would strip its dots
		version: z.string().regex(/^\d+\.\d+\.\d+(-[a-z]+\.\d+)?$/),
		// YAML reads 2026-12-08 as a date at UTC midnight
		date: z.date().transform((date) => date.toISOString().slice(0, 10)),
	}),
});

export const collections = { articles, changelog };
