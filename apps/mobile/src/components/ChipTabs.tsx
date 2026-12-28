import { type ComponentRef, useRef } from "react";
import {
	type LayoutRectangle,
	ScrollView,
	useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Chip from "@/components/Chip";
import { centeredScrollOffset } from "@/utils/centeredScrollOffset";
import { twMerge } from "@/utils/twMerge";
import { useEdgeToEdge } from "@/utils/useEdgeToEdge";

type ChipTabsProps<Key extends string> = {
	tabs: { key: Key; label: string }[];
	selected: Key | undefined;
	onSelect: (key: Key) => void;
	className?: string;
};

// Scrolls to the screen edges, the chips aligned with the content.
// The tapped chip centers, so one cut by the screen edge shows whole
export function ChipTabs<Key extends string>({
	tabs,
	selected,
	onSelect,
	className,
}: ChipTabsProps<Key>) {
	const { width: windowWidth } = useWindowDimensions();
	const { left, right } = useSafeAreaInsets();
	const { gutterStyle, bleedStyle } = useEdgeToEdge();
	const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
	const layouts = useRef<Partial<Record<Key, LayoutRectangle>>>({});
	const contentWidth = useRef(0);

	const select = (key: Key) => {
		onSelect(key);
		const layout = layouts.current[key];
		if (!layout) return;
		scrollRef.current?.scrollTo({
			x: centeredScrollOffset(layout, {
				contentWidth: contentWidth.current,
				windowWidth,
				left,
				right,
			}),
		});
	};

	return (
		<ScrollView
			ref={scrollRef}
			onContentSizeChange={(width) => {
				contentWidth.current = width;
			}}
			horizontal
			showsHorizontalScrollIndicator={false}
			accessibilityRole="tablist"
			className={twMerge("shrink-0 grow-0", className)}
			style={bleedStyle}
			contentContainerClassName="gap-2"
			contentContainerStyle={gutterStyle}
		>
			{tabs.map(({ key, label }) => (
				<Chip
					key={key}
					label={label}
					selected={key === selected}
					onLayout={({ nativeEvent }) => {
						layouts.current[key] = nativeEvent.layout;
					}}
					onPress={() => select(key)}
				/>
			))}
		</ScrollView>
	);
}
