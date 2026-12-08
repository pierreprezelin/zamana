import { renderHook } from "@testing-library/react-native";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useVerticalBarEdgeIOS } from "expo-status-bar";
import {
	useHeaderOffset,
	useHeaderScrollInset,
	useIsIphoneDuo,
} from "@/utils/iphoneDuo";

jest.mock("expo-status-bar", () => ({
	...jest.requireActual("expo-status-bar"),
	useVerticalBarEdgeIOS: jest.fn(),
}));
jest.mock("expo-router/react-navigation", () => ({
	useHeaderHeight: jest.fn(),
}));

const HEADER_HEIGHT = 70;

const render = async <T>(
	hook: () => T,
	edge: "leading" | "trailing" | null,
) => {
	jest.mocked(useVerticalBarEdgeIOS).mockReturnValue(edge);
	jest.mocked(useHeaderHeight).mockReturnValue(HEADER_HEIGHT);
	return (await renderHook(hook)).result.current;
};

describe("useIsIphoneDuo", () => {
	// Folded, or open in landscape
	it.each(["leading", "trailing"] as const)(
		"is true with a vertical bar on the %s edge",
		async (edge) => {
			expect(await render(useIsIphoneDuo, edge)).toBe(true);
		},
	);

	it("is false with the usual horizontal bars", async () => {
		expect(await render(useIsIphoneDuo, null)).toBe(false);
	});
});

describe("useHeaderOffset", () => {
	it.each([
		[null, 0],
		["trailing", HEADER_HEIGHT],
	] as const)("with a vertical bar %s, is %s", async (edge, offset) => {
		expect(await render(useHeaderOffset, edge)).toBe(offset);
	});
});

describe("useHeaderScrollInset", () => {
	it("leaves the scroll view alone below an opaque header", async () => {
		expect(await render(useHeaderScrollInset, null)).toEqual({});
	});

	it("starts the content below the see-through header", async () => {
		expect(await render(useHeaderScrollInset, "trailing")).toEqual({
			contentInset: { top: HEADER_HEIGHT },
			contentOffset: { x: 0, y: -HEADER_HEIGHT },
		});
	});
});
