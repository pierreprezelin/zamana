import {
	type LayoutChangeEvent,
	type NativeScrollEvent,
	type NativeSyntheticEvent,
	ScrollView,
	type ScrollViewProps,
	View,
} from "react-native";
import {
	ScreenFadingTitle,
	useFadingHeaderTitle,
} from "@/components/FadingHeaderTitle";
import Text from "@/components/Text";
import { useHeaderScrollInset, useIsIphoneDuo } from "@/utils/iphoneDuo";

// The iPhone Duo header has no back button beside its title: the title shows large in the content, then small at the top once scrolled away, like an article
export function useLargeTitle() {
	const isIphoneDuo = useIsIphoneDuo();
	const fadingTitle = useFadingHeaderTitle();
	const headerScrollInset = useHeaderScrollInset();
	const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
		fadingTitle.scrollY.set(event.nativeEvent.contentOffset.y);
	return {
		isIphoneDuo,
		fadingTitle,
		scrollProps: isIphoneDuo
			? { ...headerScrollInset, onScroll, scrollEventThrottle: 16 }
			: {},
	};
}

type LargeTitleProps = {
	title: string;
	largeTitle: ReturnType<typeof useLargeTitle>;
};

// First child of the scroll content
export function LargeTitle({ title, largeTitle }: LargeTitleProps) {
	const { isIphoneDuo, fadingTitle } = largeTitle;
	if (!isIphoneDuo) return null;
	const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
		fadingTitle.titleTop.set(layout.y);
		fadingTitle.titleBottom.set(layout.y + layout.height);
	};
	return (
		<Text
			onLayout={onLayout}
			accessibilityRole="header"
			className="font-recoleta text-page-title text-foreground"
		>
			{title}
		</Text>
	);
}

// After the scroll view
export function LargeTitleHeader({ title, largeTitle }: LargeTitleProps) {
	const { isIphoneDuo, fadingTitle } = largeTitle;
	if (!isIphoneDuo) return null;
	return (
		<ScreenFadingTitle
			title={title}
			scrollY={fadingTitle.scrollY}
			titleTop={fadingTitle.titleTop}
			titleBottom={fadingTitle.titleBottom}
		/>
	);
}

type LargeTitleScrollViewProps = ScrollViewProps & { title: string };

export function LargeTitleScrollView({
	title,
	children,
	...props
}: LargeTitleScrollViewProps) {
	const largeTitle = useLargeTitle();
	return (
		<View className="flex-1">
			<ScrollView {...props} {...largeTitle.scrollProps}>
				<LargeTitle title={title} largeTitle={largeTitle} />
				{children}
			</ScrollView>
			<LargeTitleHeader title={title} largeTitle={largeTitle} />
		</View>
	);
}
