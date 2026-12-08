import { renderHook } from "@testing-library/react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
	GRID_COLUMNS,
	useGridTileWidth,
} from "@/features/plants/useGridTileWidth";
import { useIsIphoneDuo } from "@/utils/iphoneDuo";
import { RAIL_SCREEN_GUTTER, SCREEN_GUTTER } from "@/utils/useEdgeToEdge";

const mockWindowWidth = 402;

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
	__esModule: true,
	default: () => ({
		width: mockWindowWidth,
		height: 874,
		scale: 3,
		fontScale: 1,
	}),
}));

jest.mock("react-native-safe-area-context", () => ({
	...jest.requireActual("react-native-safe-area-context"),
	useSafeAreaInsets: jest.fn(),
}));
jest.mock("@/utils/iphoneDuo", () => ({
	useIsIphoneDuo: jest.fn(),
}));

const RAIL_WIDTH = 84;
const GRID_GAP = 8;

const tileWidth = async ({ left = 0, right = 0 }) => {
	jest
		.mocked(useSafeAreaInsets)
		.mockReturnValue({ top: 0, bottom: 0, left, right });
	jest.mocked(useIsIphoneDuo).mockReturnValue(left > 0 || right > 0);
	return (await renderHook(() => useGridTileWidth())).result.current;
};

const gridWidth = (width: number, gutter = SCREEN_GUTTER) =>
	width * GRID_COLUMNS + GRID_GAP * (GRID_COLUMNS - 1) + gutter * 2;

describe("useGridTileWidth", () => {
	it("fills the window width without side insets", async () => {
		expect(gridWidth(await tileWidth({}))).toBe(mockWindowWidth);
	});

	// iPhone Duo moves its bars into a vertical rail, on either side
	it.each([
		["right", { right: RAIL_WIDTH }],
		["left", { left: RAIL_WIDTH }],
	])("leaves room for a rail on the %s", async (_side, insets) => {
		expect(gridWidth(await tileWidth(insets), RAIL_SCREEN_GUTTER)).toBe(
			mockWindowWidth - RAIL_WIDTH,
		);
	});
});
