import { useFocusEffect } from "expo-router";
import { createContext, useCallback, useContext } from "react";
import {
	type SharedValue,
	useAnimatedScrollHandler,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { INDICATOR_TIMING } from "@/components/TabBar";

type PlantSheetScroll = {
	scrollY: SharedValue<number>;
	// The sections scroll under the plant header, which overlays them
	paddingTop: number;
};

const PlantSheetScrollContext = createContext<PlantSheetScroll | null>(null);

export const PlantSheetScrollProvider = PlantSheetScrollContext.Provider;

export function usePlantSheetScroll() {
	const context = useContext(PlantSheetScrollContext);
	if (!context) {
		throw new Error("usePlantSheetScroll needs a PlantSheetScrollProvider");
	}
	const { scrollY, paddingTop } = context;
	const sectionScrollY = useSharedValue(0);
	const onScroll = useAnimatedScrollHandler((event) => {
		sectionScrollY.set(event.contentOffset.y);
		scrollY.set(event.contentOffset.y);
	});
	// Each section keeps its own scroll position: the header follows the one shown
	useFocusEffect(
		useCallback(() => {
			scrollY.set(withTiming(sectionScrollY.get(), INDICATOR_TIMING));
		}, [scrollY, sectionScrollY]),
	);
	return { onScroll, paddingTop };
}
