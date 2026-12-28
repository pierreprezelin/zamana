import { renderHook } from "@testing-library/react-native";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
	BOTTOM_GAP,
	TAB_BAR_HEIGHT,
	useTabBarOffset,
} from "@/utils/tabBarOffset";

jest.mock("react-native-safe-area-context", () => ({
	...jest.requireActual("react-native-safe-area-context"),
	useSafeAreaInsets: jest.fn(),
}));

const withBottomInset = (bottom: number) =>
	jest
		.mocked(useSafeAreaInsets)
		.mockReturnValue({ top: 0, right: 0, bottom, left: 0 });

const offset = async () =>
	(await renderHook(() => useTabBarOffset())).result.current;

describe("useTabBarOffset", () => {
	// The native tab bar is already in the inset of each tab
	it("is the bottom inset on iOS", async () => {
		jest.replaceProperty(Platform, "OS", "ios");
		withBottomInset(83);

		expect(await offset()).toBe(83);
	});

	it("adds the floating tab bar to its bottom offset on Android", async () => {
		jest.replaceProperty(Platform, "OS", "android");
		withBottomInset(24);
		expect(await offset()).toBe(24 + TAB_BAR_HEIGHT);

		withBottomInset(0);
		expect(await offset()).toBe(BOTTOM_GAP + TAB_BAR_HEIGHT);
	});

	it("keeps a gap above the Android button navigation bar", async () => {
		jest.replaceProperty(Platform, "OS", "android");
		withBottomInset(48);

		expect(await offset()).toBe(48 + BOTTOM_GAP + TAB_BAR_HEIGHT);
	});
});
