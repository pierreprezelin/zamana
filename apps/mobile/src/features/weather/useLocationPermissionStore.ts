import * as Location from "expo-location";
import { Linking } from "react-native";
import { create } from "zustand";

type LocationPermissionState = {
	status: Location.PermissionStatus | null;
	canAskAgain: boolean;
	refresh: () => Promise<void>;
	// Only while the app is in use: the background refresh reuses the last known place
	request: () => Promise<void>;
};

export const useLocationPermissionStore = create<LocationPermissionState>()(
	(set, get) => {
		const apply = ({
			status,
			canAskAgain,
		}: Location.LocationPermissionResponse) => set({ status, canAskAgain });

		return {
			status: null,
			canAskAgain: true,
			refresh: async () => {
				try {
					apply(await Location.getForegroundPermissionsAsync());
				} catch (error) {
					console.warn("Location permission not read", error);
				}
			},
			request: async () => {
				try {
					if (!get().canAskAgain) return await Linking.openSettings();
					// A grant straight from an unknown status would pass for the first read at launch
					if (get().status === null) await get().refresh();
					apply(await Location.requestForegroundPermissionsAsync());
				} catch (error) {
					console.warn("Location permission not asked", error);
				}
			},
		};
	},
);
