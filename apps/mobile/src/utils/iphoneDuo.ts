import { useHeaderHeight } from "expo-router/react-navigation";
import { useVerticalBarEdgeIOS } from "expo-status-bar";
import { Platform } from "react-native";

// What the iPhone Duo needs beyond the safe area insets. The side insets, and the gutter of useEdgeToEdge, follow its rail on their own.

const useVerticalBarEdge =
	Platform.OS === "ios" ? useVerticalBarEdgeIOS : () => null;

// iPhone Duo, folded or open in landscape: iOS moves the status, navigation and tab bars into a vertical rail
export function useIsIphoneDuo() {
	return useVerticalBarEdge() !== null;
}

// Stack header on the iPhone Duo: the back button lives in the rail, the title in the content (LargeTitle, ScreenFadingTitle), which scrolls up to the screen top (useHeaderScrollInset)
export const DUO_HEADER_OPTIONS = {
	headerTitle: "",
	headerTransparent: true,
	headerBackground: () => null,
	headerStyle: { backgroundColor: "transparent" },
	scrollEdgeEffects: { top: "hidden" },
} as const;

// Under DUO_HEADER_OPTIONS, the header is see-through: what the screen shows starts below it, by this much
export function useHeaderOffset() {
	const headerHeight = useHeaderHeight();
	return useIsIphoneDuo() ? headerHeight : 0;
}

// For the main scroll view of a stack screen: the content scrolls under the header up to the screen top
export function useHeaderScrollInset() {
	const headerOffset = useHeaderOffset();
	if (!headerOffset) return {};
	return {
		contentInset: { top: headerOffset },
		contentOffset: { x: 0, y: -headerOffset },
	};
}
