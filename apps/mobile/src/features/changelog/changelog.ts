import { z } from "zod";

// Bounds far above the real changelog, so a broken site can't bloat the app storage
const MAX_RELEASES = 200;

const releaseSchema = z.object({
	version: z.string().regex(/^\d+\.\d+\.\d+(-[a-z]+\.\d+)?$/),
	date: z.iso.date(),
	body: z.string().max(10_000),
});

export type Release = z.infer<typeof releaseSchema>;

// The site is outside the app: one release in a newer format is skipped, not the whole changelog
export const parseChangelog = (data: unknown): Release[] =>
	z
		.array(z.unknown())
		.max(MAX_RELEASES)
		.parse(data)
		.flatMap((item) => {
			const parsed = releaseSchema.safeParse(item);
			return parsed.success ? [parsed.data] : [];
		});
