import { type ComponentRef, type RefObject, useEffect, useRef } from "react";
import {
	Keyboard,
	type NativeScrollEvent,
	type NativeSyntheticEvent,
	Platform,
	type ScrollView,
	TextInput,
} from "react-native";

// Keeps the bottom border of the field in sight above the sticky bar
const SPACING_ABOVE_BAR = 1;

// iOS only scrolls the caret of a focused field into sight, leaving its bottom border under the sticky bar.
// Returns the onScroll handler of the scroll view, which tracks its offset on iOS.
export function useFocusedFieldInView(
	scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>,
) {
	const offset = useRef(0);

	useEffect(() => {
		if (Platform.OS !== "ios") return;
		const subscription = Keyboard.addListener("keyboardDidShow", () => {
			const field = TextInput.State.currentlyFocusedInput();
			const scroll = scrollRef.current;
			if (!field || !scroll) return;
			field.measureInWindow((_x, fieldY, _width, fieldHeight) =>
				scroll.measureInWindow(
					(_scrollX, scrollY, _scrollWidth, scrollHeight) => {
						const hidden =
							fieldY +
							fieldHeight +
							SPACING_ABOVE_BAR -
							(scrollY + scrollHeight);
						if (hidden > 0) scroll.scrollTo({ y: offset.current + hidden });
					},
				),
			);
		});
		return () => subscription.remove();
	}, [scrollRef]);

	// No scroll events at all where nothing reads them
	return Platform.OS === "ios"
		? (event: NativeSyntheticEvent<NativeScrollEvent>) => {
				offset.current = event.nativeEvent.contentOffset.y;
			}
		: undefined;
}
