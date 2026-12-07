import { renderHook } from "@testing-library/react-native";
import { Platform } from "react-native";
import { useScreenInsets } from "@/utils/useScreenInsets";

const screen = { top: 59, right: 0, bottom: 34, left: 0 };
// Within an iOS tab: the tab bar is part of the bottom inset
const tab = { top: 0, right: 0, bottom: 83, left: 0 };

jest.mock("react-native-safe-area-context", () => ({
	initialWindowMetrics: { insets: screen },
	useSafeAreaInsets: () => tab,
}));

describe("useScreenInsets", () => {
	it("keeps the insets of the whole screen on iOS", async () => {
		jest.replaceProperty(Platform, "OS", "ios");

		const { result } = await renderHook(() => useScreenInsets());

		expect(result.current).toEqual(screen);
	});

	it("follows the live insets on Android", async () => {
		jest.replaceProperty(Platform, "OS", "android");

		const { result } = await renderHook(() => useScreenInsets());

		expect(result.current).toEqual(tab);
	});
});
