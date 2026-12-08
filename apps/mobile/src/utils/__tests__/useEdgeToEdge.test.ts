import { renderHook } from "@testing-library/react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsIphoneDuo } from "@/utils/iphoneDuo";
import {
	RAIL_SCREEN_GUTTER,
	SCREEN_GUTTER,
	useEdgeToEdge,
	useScreenSidePadding,
} from "@/utils/useEdgeToEdge";

jest.mock("react-native-safe-area-context", () => ({
	...jest.requireActual("react-native-safe-area-context"),
	useSafeAreaInsets: jest.fn(),
}));
jest.mock("@/utils/iphoneDuo", () => ({
	useIsIphoneDuo: jest.fn(),
}));

const RAIL_WIDTH = 84;

const edgeToEdge = async ({ left = 0, right = 0, bottom = 0 }) => {
	jest
		.mocked(useSafeAreaInsets)
		.mockReturnValue({ top: 0, bottom, left, right });
	jest.mocked(useIsIphoneDuo).mockReturnValue(left > 0 || right > 0);
	return (await renderHook(() => useEdgeToEdge())).result.current;
};

describe("useScreenSidePadding", () => {
	const sidePadding = async ({ left = 0, right = 0 }) => {
		jest
			.mocked(useSafeAreaInsets)
			.mockReturnValue({ top: 0, bottom: 0, left, right });
		jest.mocked(useIsIphoneDuo).mockReturnValue(left > 0 || right > 0);
		return (await renderHook(() => useScreenSidePadding())).result.current;
	};

	it("adds nothing without a rail, the screens pad their content themselves", async () => {
		expect(await sidePadding({})).toEqual({ paddingLeft: 0, paddingRight: 0 });
	});

	it("clears the rail and widens the screen gutter on the iPhone Duo", async () => {
		const extra = RAIL_SCREEN_GUTTER - SCREEN_GUTTER;

		expect(await sidePadding({ right: RAIL_WIDTH })).toEqual({
			paddingLeft: extra,
			paddingRight: RAIL_WIDTH + extra,
		});
	});
});

describe("useEdgeToEdge", () => {
	it("keeps the content one gutter from the screen edges", async () => {
		const { gutterStyle, bleedStyle } = await edgeToEdge({});

		expect(gutterStyle).toEqual({
			paddingLeft: SCREEN_GUTTER,
			paddingRight: SCREEN_GUTTER,
		});
		expect(bleedStyle).toEqual({
			marginLeft: -SCREEN_GUTTER,
			marginRight: -SCREEN_GUTTER,
		});
	});

	// A list scrolls under the iPhone Duo rail, its content stays clear of it, with the wider iOS margins of the Duo
	it("adds the rail to its side only", async () => {
		const { gutterStyle, bleedStyle } = await edgeToEdge({
			right: RAIL_WIDTH,
		});

		expect(gutterStyle).toEqual({
			paddingLeft: RAIL_SCREEN_GUTTER,
			paddingRight: RAIL_SCREEN_GUTTER + RAIL_WIDTH,
		});
		expect(bleedStyle).toEqual({
			marginLeft: -RAIL_SCREEN_GUTTER,
			marginRight: -RAIL_SCREEN_GUTTER - RAIL_WIDTH,
		});
	});

	it("leaves the scroll bar to iOS without a rail", async () => {
		const { scrollIndicatorProps } = await edgeToEdge({ bottom: 34 });

		expect(scrollIndicatorProps).toEqual({});
	});

	// iOS would add the rail a second time to insets set by hand: they are all set here, the tab bar included
	it("keeps the scroll bar clear of the rail and the tab bar", async () => {
		const { scrollIndicatorProps } = await edgeToEdge({
			right: RAIL_WIDTH,
			bottom: 34,
		});

		expect(scrollIndicatorProps).toEqual({
			automaticallyAdjustsScrollIndicatorInsets: false,
			scrollIndicatorInsets: { left: 0, right: RAIL_WIDTH, bottom: 34 },
		});
	});
});
