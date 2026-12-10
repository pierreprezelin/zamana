import type { APIRoute, GetStaticPaths } from "astro";
import { getChangelog } from "@/changelog";
import type { Locale } from "@/i18n";

export const getStaticPaths = (() =>
	(["fr", "en"] satisfies Locale[]).map((locale) => ({
		params: { locale },
	}))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) => {
	const releases = await getChangelog(params.locale as Locale);

	return Response.json(
		releases.map(({ data, body }) => ({
			version: data.version,
			date: data.date,
			body: body?.trim() ?? "",
		})),
	);
};
