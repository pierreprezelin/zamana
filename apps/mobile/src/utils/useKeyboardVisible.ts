import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

// Android has no "will" events
export function useKeyboardVisible() {
	const [visible, setVisible] = useState(() => Keyboard.isVisible());

	useEffect(() => {
		const when = Platform.OS === "ios" ? "Will" : "Did";
		const subscriptions = [
			Keyboard.addListener(`keyboard${when}Show`, () => setVisible(true)),
			Keyboard.addListener(`keyboard${when}Hide`, () => setVisible(false)),
		];
		return () => {
			for (const subscription of subscriptions) subscription.remove();
		};
	}, []);

	return visible;
}
