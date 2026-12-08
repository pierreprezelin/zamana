import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useScreenGutter } from "@/utils/useEdgeToEdge";

const GRID_GAP = 8;
export const GRID_COLUMNS = 3;

export const useGridTileWidth = () => {
	const { width } = useWindowDimensions();
	const { left, right } = useSafeAreaInsets();
	const gutter = useScreenGutter();
	const gridWidth = width - left - right - gutter * 2;
	return (gridWidth - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS;
};
