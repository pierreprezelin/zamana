import {
	BottomSheetBackdrop,
	type BottomSheetBackdropProps,
	BottomSheetHandle,
	type BottomSheetHandleProps,
	BottomSheetModal,
	BottomSheetScrollView,
	useBottomSheetModal,
} from "@gorhom/bottom-sheet";
import {
	type ComponentProps,
	type ReactNode,
	type Ref,
	useCallback,
} from "react";
import { Keyboard, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCSSVariable } from "uniwind";
import { Ionicons } from "@/components/ionicons";
import Pressable from "@/components/Pressable";
import Text from "@/components/Text";
import { t } from "@/utils/i18n";
import { twMerge } from "@/utils/twMerge";
import { useScreenGutter } from "@/utils/useEdgeToEdge";
import { useScreenInsets } from "@/utils/useScreenInsets";
import { useSheetBackHandler } from "@/utils/useSheetBackHandler";

const MIN_BOTTOM_SPACING = 16;

type BottomSheetProps = {
	ref: Ref<BottomSheetModal>;
	title: string;
	children?: ReactNode;
	actions?: ReactNode;
	// Buttons at the end of the children, to rest on the bottom inset like the actions
	endsWithButtons?: boolean;
	closable?: boolean;
};

const Backdrop = (props: ComponentProps<typeof BottomSheetBackdrop>) => {
	const backgroundColor = useCSSVariable("--color-backdrop") as string;

	return (
		<BottomSheetBackdrop
			{...props}
			appearsOnIndex={0}
			disappearsOnIndex={-1}
			opacity={0.75}
			style={[props.style, { backgroundColor }]}
		/>
	);
};

const LockedBackdrop = (props: BottomSheetBackdropProps) => (
	<Backdrop {...props} pressBehavior="none" />
);

const BackHandling = ({ closable }: { closable: boolean }) => {
	useSheetBackHandler(closable);
	return null;
};

export default function BottomSheet({
	ref,
	title,
	children,
	actions,
	endsWithButtons = false,
	closable = true,
}: BottomSheetProps) {
	const surfaceColor = useCSSVariable("--color-surface") as string;
	const handleColor = useCSSVariable("--color-border") as string;
	// The sheet covers the whole screen, tab bar included
	const { top, bottom } = useScreenInsets();
	// Live, unlike useScreenInsets: the iPhone Duo rail comes and goes as the phone folds
	const { left, right } = useSafeAreaInsets();
	const gutter = useScreenGutter();
	const { dismiss } = useBottomSheetModal();
	// Buttons rest on the bottom inset. So does text on iOS, whose inset is tall, but not on Android's thin one
	const childrenRestOnInset =
		!actions && (endsWithButtons || Platform.OS === "ios");

	// The title and the close button stay at the top when the content scrolls
	const Header = useCallback(
		(props: BottomSheetHandleProps) => (
			<View>
				{closable && (
					<BottomSheetHandle
						{...props}
						indicatorStyle={{ backgroundColor: handleColor }}
					/>
				)}
				<View
					className={twMerge(
						"flex-row items-center justify-between gap-4 p-4",
						closable && "pt-0",
					)}
					style={{ paddingHorizontal: gutter }}
				>
					<Text
						accessibilityRole="header"
						className="flex-1 font-recoleta text-section-title text-foreground mt-1.5"
					>
						{title}
					</Text>
					{closable && (
						<Pressable
							accessibilityRole="button"
							accessibilityLabel={t("common.close")}
							pressedOpacity={0.5}
							hitSlop={10}
							onPress={() => dismiss()}
						>
							<Ionicons name="close" size={24} className="text-foreground" />
						</Pressable>
					)}
				</View>
			</View>
		),
		[closable, handleColor, title, dismiss, gutter],
	);

	return (
		<BottomSheetModal
			ref={ref}
			// A sheet taller than the screen stops below the status bar
			topInset={top}
			style={{ marginLeft: left, marginRight: right }}
			// Keeps the sheet below mounted when another one opens from it, or the new one unmounts with its parent
			stackBehavior="push"
			backdropComponent={closable ? Backdrop : LockedBackdrop}
			enablePanDownToClose={closable}
			handleComponent={Header}
			backgroundStyle={{
				backgroundColor: surfaceColor,
				borderRadius: 24,
			}}
			keyboardBehavior="interactive"
			keyboardBlurBehavior="restore"
			// A keyboard left open by a field of the screen would hide the sheet
			onAnimate={(fromIndex, toIndex) => {
				if (fromIndex === -1 && toIndex >= 0) Keyboard.dismiss();
			}}
		>
			<BackHandling closable={closable} />
			{/* Scrolls once the keyboard leaves too little room, so the actions stay reachable */}
			<BottomSheetScrollView
				// Without a home indicator, like on an iPhone SE, the last button keeps off the screen edge
				contentContainerStyle={{
					paddingBottom: Math.max(bottom, MIN_BOTTOM_SPACING),
				}}
				keyboardShouldPersistTaps="handled"
				// The content only scrolls when it does not fit, without iOS stretching it
				bounces={false}
			>
				<View
					className={twMerge("gap-4 pb-4", childrenRestOnInset && "pb-0")}
					style={{ paddingHorizontal: gutter }}
				>
					{children}
				</View>
				{actions && (
					<View className="gap-2" style={{ paddingHorizontal: gutter }}>
						{actions}
					</View>
				)}
			</BottomSheetScrollView>
		</BottomSheetModal>
	);
}
