import { renderHook } from "@testing-library/react-native";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTabBarOffset } from "@/utils/tabBarOffset";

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
		expect(await offset()).toBe(24 + 56);

		withBottomInset(0);
		expect(await offset()).toBe(16 + 56);
	});
});
