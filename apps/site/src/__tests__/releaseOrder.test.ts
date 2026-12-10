import { describe, expect, it } from "bun:test";
import { byNewest, findDuplicateVersion } from "@/releaseOrder";

const release = (version: string, date: string) => ({
	data: { version, date },
});

describe("byNewest", () => {
	it("puts the latest date first", () => {
		const releases = [
			release("1.0.0-beta.1", "2026-11-27"),
			release("1.0.0-beta.4", "2026-11-29"),
		];

		expect(releases.sort(byNewest).map(({ data }) => data.version)).toEqual([
			"1.0.0-beta.4",
			"1.0.0-beta.1",
		]);
	});

	it.each([
		["a higher beta number", "1.0.0-beta.10", "1.0.0-beta.9"],
		["a stable release over its betas", "1.0.0", "1.0.0-beta.6"],
		["a higher patch", "1.0.1", "1.0.0"],
	])("breaks a same-day tie with %s", (_, newer, older) => {
		const releases = [
			release(older, "2026-12-08"),
			release(newer, "2026-12-08"),
		];

		expect(releases.sort(byNewest)[0]?.data.version).toBe(newer);
	});
});

describe("findDuplicateVersion", () => {
	it("finds a version declared twice", () => {
		expect(
			findDuplicateVersion([
				release("1.0.0", "2027-01-15"),
				release("1.0.0", "2027-01-20"),
			]),
		).toBe("1.0.0");
	});

	it("finds nothing among distinct versions", () => {
		expect(
			findDuplicateVersion([
				release("1.0.0-beta.6", "2026-12-08"),
				release("1.0.0", "2027-01-15"),
			]),
		).toBeUndefined();
	});
});
