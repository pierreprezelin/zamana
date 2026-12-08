import { type ReactNode, type Ref, useState } from "react";
import { Platform, View } from "react-native";
import {
	KeyboardAwareScrollView,
	type KeyboardAwareScrollViewRef,
	KeyboardStickyView,
} from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";
import {
	LargeTitle,
	LargeTitleHeader,
	useLargeTitle,
} from "@/components/LargeTitle";

const StyledKeyboardAwareScrollView = withUniwind(KeyboardAwareScrollView);

const ABOVE_KEYBOARD_SPACING = 16;
// iOS reports the caret line ~15px above the bottom of the one-line field, Android almost at it
const CARET_TO_FIELD_BOTTOM = Platform.OS === "ios" ? 16 : 8;

type KeyboardFormLayoutProps = {
	title: string;
	children: ReactNode;
	actions: ReactNode;
	scrollRef?: Ref<KeyboardAwareScrollViewRef>;
	contentContainerClassName?: string;
};

export default function KeyboardFormLayout({
	title,
	children,
	actions,
	scrollRef,
	contentContainerClassName,
}: KeyboardFormLayoutProps) {
	const { bottom } = useSafeAreaInsets();
	const largeTitle = useLargeTitle();
	const [actionsHeight, setActionsHeight] = useState(0);
	// Over the keyboard, the actions trade their bottom inset for the spacing above it
	const actionsAboveKeyboard = actionsHeight - bottom + ABOVE_KEYBOARD_SPACING;

	return (
		<View className="flex-1">
			<StyledKeyboardAwareScrollView
				{...largeTitle.scrollProps}
				ref={scrollRef}
				bottomOffset={actionsAboveKeyboard + CARET_TO_FIELD_BOTTOM}
				keyboardShouldPersistTaps="handled"
				// The form stays where the user left it, like a picked suggestion that closes the keyboard
				disableScrollOnKeyboardHide
				contentContainerClassName={contentContainerClassName}
			>
				<LargeTitle title={title} largeTitle={largeTitle} />
				{children}
			</StyledKeyboardAwareScrollView>
			<LargeTitleHeader title={title} largeTitle={largeTitle} />

			{/* The keyboard covers the bottom inset, which would otherwise leave a gap above it */}
			<KeyboardStickyView offset={{ opened: bottom - ABOVE_KEYBOARD_SPACING }}>
				<View
					className="gap-2 bg-background px-4 pt-2.5"
					style={{ paddingBottom: bottom }}
					onLayout={(event) =>
						setActionsHeight(event.nativeEvent.layout.height)
					}
				>
					{actions}
				</View>
			</KeyboardStickyView>
		</View>
	);
}
