import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const BOTTOM_GAP = 16;
// Android does not expose its navigation mode: the bottom inset is about 24 with gestures, 48 with buttons
const BUTTON_NAVIGATION_MIN_INSET = 40;
// Same height as the native iOS tab bar: 54 per tab plus the 4 padding on each side
export const TAB_BAR_HEIGHT = 62;

export function useTabBarBottom() {
	const { bottom } = useSafeAreaInsets();
	return bottom >= BUTTON_NAVIGATION_MIN_INSET
		? bottom + BOTTOM_GAP
		: Math.max(bottom, BOTTOM_GAP);
}

// Space covered by the tab bar at the bottom of a tab screen.
// The native iOS tab bar is already in the bottom inset there: NativeTabs gives each tab its own SafeAreaProvider
export function useTabBarOffset() {
	const { bottom } = useSafeAreaInsets();
	const floatingTabBarBottom = useTabBarBottom();
	return Platform.OS === "ios" ? bottom : floatingTabBarBottom + TAB_BAR_HEIGHT;
}
