import { Stack } from "expo-router";
import { type ComponentProps, useRef } from "react";
import type { HostInstance, TextInstance } from "react-native";
import Animated, {
	Extrapolation,
	interpolate,
	type SharedValue,
	useAnimatedScrollHandler,
	useAnimatedStyle,
	useSharedValue,
} from "react-native-reanimated";
import { useIsIphoneDuo } from "@/utils/iphoneDuo";
import { twMerge } from "@/utils/twMerge";
import { SCREEN_GUTTER, useScreenSidePadding } from "@/utils/useEdgeToEdge";

// The screen title lives in the content: it shows up in the header as the header covers it
export function useFadingHeaderTitle<
	Container extends HostInstance = HostInstance,
>() {
	const scrollY = useSharedValue(0);
	const titleTop = useSharedValue(0);
	const titleBottom = useSharedValue(0);
	// What scrolls under the header, the title is measured from its top
	const containerRef = useRef<Container>(null);
	const titleRef = useRef<TextInstance>(null);
	const onScroll = useAnimatedScrollHandler((event) => {
		scrollY.set(event.contentOffset.y);
	});
	const onTitleLayout = () => {
		if (!containerRef.current) return;
		titleRef.current?.measureLayout(containerRef.current, (_x, y, _w, h) => {
			titleTop.set(y);
			titleBottom.set(y + h);
		});
	};
	return {
		scrollY,
		titleTop,
		titleBottom,
		onScroll,
		containerRef,
		titleRef,
		onTitleLayout,
	};
}

type Props = {
	title: string;
	scrollY: SharedValue<number>;
	titleTop: SharedValue<number>;
	titleBottom: SharedValue<number>;
	className?: string;
	style?: ComponentProps<typeof Animated.Text>["style"];
};

export function FadingHeaderTitle({
	title,
	scrollY,
	titleTop,
	titleBottom,
	className,
	style,
}: Props) {
	const fadeStyle = useAnimatedStyle(() => ({
		opacity: interpolate(
			scrollY.get(),
			[titleTop.get(), titleBottom.get()],
			[0, 1],
			Extrapolation.CLAMP,
		),
	}));
	return (
		<Animated.Text
			numberOfLines={1}
			// Already read from the content title
			accessibilityElementsHidden
			importantForAccessibility="no-hide-descendants"
			style={[fadeStyle, style]}
			className={twMerge(
				"font-recoleta text-card-title text-foreground",
				className,
			)}
			// Over the content on the iPhone Duo: swipes and taps go through to it
			pointerEvents="none"
		>
			{title}
		</Animated.Text>
	);
}

type ScreenFadingTitleProps = Omit<Props, "className" | "style">;

// The header title of a stack screen whose title lives in its content. The iPhone Duo header has no room for it: it shows over the top of the screen instead, as the plant sheet does
export function ScreenFadingTitle(props: ScreenFadingTitleProps) {
	const isIphoneDuo = useIsIphoneDuo();
	const { paddingLeft, paddingRight } = useScreenSidePadding();
	if (!isIphoneDuo) {
		return (
			<Stack.Screen
				options={{ headerTitle: () => <FadingHeaderTitle {...props} /> }}
			/>
		);
	}
	return (
		<FadingHeaderTitle
			{...props}
			// Spans the screen padding, which keeps clear of the rail, so it covers the content scrolling under it
			className="absolute top-0 bg-background pt-4 pb-2"
			style={{
				left: -paddingLeft,
				right: -paddingRight,
				paddingLeft: paddingLeft + SCREEN_GUTTER,
				paddingRight: paddingRight + SCREEN_GUTTER,
			}}
		/>
	);
}
