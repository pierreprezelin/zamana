import { useIsFocused } from "expo-router";
import { useEffect, useReducer } from "react";
import { AppState } from "react-native";
import { toISODate } from "@/utils/dates";

// Re-renders on focus and on return to the foreground, so a screen left open overnight catches up with the date
export const useToday = () => {
	useIsFocused();
	const [, rerender] = useReducer((count: number) => count + 1, 0);

	useEffect(() => {
		const subscription = AppState.addEventListener("change", (status) => {
			if (status === "active") rerender();
		});
		return () => subscription.remove();
	}, []);

	return toISODate(new Date());
};
