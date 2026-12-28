import { centeredScrollOffset } from "@/utils/centeredScrollOffset";

describe("centeredScrollOffset", () => {
	const row = { contentWidth: 1000, windowWidth: 400, left: 0, right: 0 };

	it("centers the item in the window", () => {
		expect(centeredScrollOffset({ x: 450, width: 100 }, row)).toBe(300);
	});

	it("stays at the start for the first items and at the end for the last ones", () => {
		expect(centeredScrollOffset({ x: 16, width: 100 }, row)).toBe(0);
		expect(centeredScrollOffset({ x: 884, width: 100 }, row)).toBe(600);
	});

	it("does not scroll a row narrower than the window", () => {
		expect(
			centeredScrollOffset(
				{ x: 200, width: 100 },
				{ ...row, contentWidth: 300 },
			),
		).toBe(0);
	});

	it("centers in the part of the window left visible by the insets", () => {
		expect(
			centeredScrollOffset({ x: 450, width: 100 }, { ...row, left: 80 }),
		).toBe(260);
	});
});
