import { useIsFocused } from "expo-router";
import { toISODate } from "@/utils/dates";

// Re-renders on focus, so a screen left open overnight catches up with the date
export const useToday = () => {
	useIsFocused();
	return toISODate(new Date());
};
