import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useIsIphoneDuo } from "@/utils/iphoneDuo";

export const SCREEN_GUTTER = 16;
// The iOS layout margins of the iPhone Duo, where the header titles stand
export const RAIL_SCREEN_GUTTER = 20;

export function useScreenGutter() {
	return useIsIphoneDuo() ? RAIL_SCREEN_GUTTER : SCREEN_GUTTER;
}

// Around a screen that pads its content by SCREEN_GUTTER itself: keeps it out of the rail, with the gutter of the iPhone Duo
export function useScreenSidePadding() {
	const { left, right } = useSafeAreaInsets();
	const extraGutter = useScreenGutter() - SCREEN_GUTTER;
	return { paddingLeft: left + extraGutter, paddingRight: right + extraGutter };
}

// A list or a carousel bleeds to the screen edges, under the iPhone Duo rail, while its content keeps clear of it
export function useEdgeToEdge() {
	const { left, right, bottom } = useSafeAreaInsets();
	const gutter = useScreenGutter();
	const isIphoneDuo = useIsIphoneDuo();
	const gutterLeft = gutter + left;
	const gutterRight = gutter + right;
	return {
		gutterStyle: { paddingLeft: gutterLeft, paddingRight: gutterRight },
		bleedStyle: { marginLeft: -gutterLeft, marginRight: -gutterRight },
		// iOS would add the rail a second time to insets set by hand, so they are all set here
		scrollIndicatorProps: isIphoneDuo
			? {
					automaticallyAdjustsScrollIndicatorInsets: false,
					scrollIndicatorInsets: { left, right, bottom },
				}
			: {},
	};
}
