import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const MIN_BOTTOM_OFFSET = 16;
// Same height as the native iOS tab bar: 54 per tab plus the 4 padding on each side
export const TAB_BAR_HEIGHT = 62;

export function useTabBarBottom() {
	const { bottom } = useSafeAreaInsets();
	return Math.max(bottom, MIN_BOTTOM_OFFSET);
}

// Space covered by the tab bar at the bottom of a tab screen.
// The native iOS tab bar is already in the bottom inset there: NativeTabs gives each tab its own SafeAreaProvider
export function useTabBarOffset() {
	const { bottom } = useSafeAreaInsets();
	const floatingTabBarBottom = useTabBarBottom();
	return Platform.OS === "ios" ? bottom : floatingTabBarBottom + TAB_BAR_HEIGHT;
}
