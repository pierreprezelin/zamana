import { fetchChangelog } from "@/features/changelog/fetchChangelog";
import { getJson } from "@/utils/getJson";

jest.mock("@/utils/getJson", () => ({ getJson: jest.fn() }));

const release = {
	version: "1.0.0-beta.6",
	date: "2026-12-08",
	body: "## 💅 Improvements",
};

describe("fetchChangelog", () => {
	it("fetches the changelog of the language", async () => {
		jest.mocked(getJson).mockResolvedValue([release]);

		await expect(fetchChangelog("en")).resolves.toEqual([release]);
		expect(getJson).toHaveBeenCalledWith(
			expect.stringMatching(/\/changelog\/en\.json$/),
		);
	});

	it("rejects when the site cannot be reached", async () => {
		jest.mocked(getJson).mockRejectedValue(new Error("offline"));

		await expect(fetchChangelog("fr")).rejects.toThrow("offline");
	});
});
