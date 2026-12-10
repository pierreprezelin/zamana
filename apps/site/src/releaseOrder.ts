type Release = { data: { version: string; date: string } };

const NUMERIC = { numeric: true } as const;

// SemVer: 1.0.0 comes after 1.0.0-beta.6, and beta.10 after beta.9
const compareVersions = (a: string, b: string) => {
	const [coreA = "", preA] = a.split("-");
	const [coreB = "", preB] = b.split("-");
	const byCore = coreA.localeCompare(coreB, "en", NUMERIC);
	if (byCore || preA === preB) return byCore;
	if (!preA) return 1;
	if (!preB) return -1;
	return preA.localeCompare(preB, "en", NUMERIC);
};

// Two releases can share a day: the version then breaks the tie
export const byNewest = (a: Release, b: Release) =>
	b.data.date.localeCompare(a.data.date) ||
	compareVersions(b.data.version, a.data.version);

export const findDuplicateVersion = (releases: Release[]) =>
	releases.find(
		({ data }, index) =>
			releases.findIndex((other) => other.data.version === data.version) !==
			index,
	)?.data.version;
