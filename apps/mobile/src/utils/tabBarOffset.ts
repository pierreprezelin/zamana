import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const MIN_BOTTOM_OFFSET = 16;
export const TAB_BAR_HEIGHT = 56;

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
