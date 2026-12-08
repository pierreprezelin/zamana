import { Platform } from "react-native";
import {
	initialWindowMetrics,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

// The insets of the whole screen. Within an iOS tab they include the tab bar, and are 0 for an instant on its first display.
// ponytail: measured at launch, stale once an iPhone Duo folds or unfolds; use the root live insets if a screen shows it
export function useScreenInsets() {
	const insets = useSafeAreaInsets();
	return Platform.OS === "ios" && initialWindowMetrics
		? initialWindowMetrics.insets
		: insets;
}
