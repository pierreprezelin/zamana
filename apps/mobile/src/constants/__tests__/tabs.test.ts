import { tabLabel } from "@/constants/tabs";

describe("tabLabel", () => {
	it("names the focused tab", () => {
		expect(tabLabel("garden")).toBe("Jardin");
	});

	it("names the first tab before any tab was focused", () => {
		expect(tabLabel(undefined)).toBe("Aujourd’hui");
	});
});
