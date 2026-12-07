import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboardVisible } from "@/utils/useKeyboardVisible";

const ABOVE_KEYBOARD_SPACING = 16;

// Below the ScrollView, inside the KeyboardAvoidingView so that it rises above the keyboard.
// The keyboard covers the bottom inset, which would otherwise leave a gap above it.
export default function StickyActionBar({ children }: { children: ReactNode }) {
	const { bottom } = useSafeAreaInsets();
	const keyboardVisible = useKeyboardVisible();

	return (
		<View
			className="gap-2 bg-background px-4 pt-2.5"
			style={{
				paddingBottom: keyboardVisible ? ABOVE_KEYBOARD_SPACING : bottom,
			}}
		>
			{children}
		</View>
	);
}
