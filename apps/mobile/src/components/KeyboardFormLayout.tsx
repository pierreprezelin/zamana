import { type ReactNode, type Ref, useState } from "react";
import { View } from "react-native";
import {
	KeyboardAwareScrollView,
	type KeyboardAwareScrollViewRef,
	KeyboardStickyView,
} from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";

const StyledKeyboardAwareScrollView = withUniwind(KeyboardAwareScrollView);

const ABOVE_KEYBOARD_SPACING = 16;
// From the caret to the bottom border of a one-line field, which stays in sight above the actions
const CARET_TO_FIELD_BOTTOM = 8;

type KeyboardFormLayoutProps = {
	children: ReactNode;
	actions: ReactNode;
	scrollRef?: Ref<KeyboardAwareScrollViewRef>;
	contentContainerClassName?: string;
};

// A form whose focused field and action bar both stay above the keyboard
export default function KeyboardFormLayout({
	children,
	actions,
	scrollRef,
	contentContainerClassName,
}: KeyboardFormLayoutProps) {
	const { bottom } = useSafeAreaInsets();
	const [actionsHeight, setActionsHeight] = useState(0);
	// Over the keyboard, the actions trade their bottom inset for the spacing above it
	const actionsAboveKeyboard = actionsHeight - bottom + ABOVE_KEYBOARD_SPACING;

	return (
		<View className="flex-1">
			<StyledKeyboardAwareScrollView
				ref={scrollRef}
				bottomOffset={actionsAboveKeyboard + CARET_TO_FIELD_BOTTOM}
				keyboardShouldPersistTaps="handled"
				// The form stays where the user left it, like a picked suggestion that closes the keyboard
				disableScrollOnKeyboardHide
				contentContainerClassName={contentContainerClassName}
			>
				{children}
			</StyledKeyboardAwareScrollView>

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
