import { useBottomSheetModal } from "@gorhom/bottom-sheet";
import { useEffect } from "react";
import { BackHandler } from "react-native";

// The sheet library ignores the Android back button, which would leave the screen below.
// To call from inside the sheet, mounted only while it is open: the last one opened gets the event first
export function useSheetBackHandler(closable: boolean) {
	const { dismiss } = useBottomSheetModal();

	useEffect(() => {
		const subscription = BackHandler.addEventListener(
			"hardwareBackPress",
			() => {
				if (closable) dismiss();
				return true;
			},
		);
		return () => subscription.remove();
	}, [closable, dismiss]);
}
