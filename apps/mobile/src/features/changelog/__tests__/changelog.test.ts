import { parseChangelog, type Release } from "@/features/changelog/changelog";

const release = (overrides: Partial<Release>): Release => ({
	version: "1.0.0-beta.6",
	date: "2026-12-08",
	body: "## 💅 Improvements\n\n- **iOS**: Made Zamana fit the iPhone Duo screen.",
	...overrides,
});

describe("parseChangelog", () => {
	it("accepts the releases published by the site", () => {
		const releases = [
			release({}),
			release({ version: "1.0.0", date: "2027-01-15" }),
		];

		expect(parseChangelog(releases)).toEqual(releases);
	});

	it.each([
		["a malformed version", { version: "v1.0" }],
		["an unreadable date", { date: "someday" }],
		["a missing body", { body: undefined }],
		["an oversized body", { body: "a".repeat(10_001) }],
	])("skips a release with %s, keeping the others", (_, overrides) => {
		const valid = release({});

		expect(parseChangelog([valid, { ...release({}), ...overrides }])).toEqual([
			valid,
		]);
	});

	it.each([
		["something else than a list", { releases: [] }],
		["far too many releases", Array.from({ length: 201 }, () => release({}))],
	])("rejects %s", (_, input) => {
		expect(() => parseChangelog(input)).toThrow();
	});
});
