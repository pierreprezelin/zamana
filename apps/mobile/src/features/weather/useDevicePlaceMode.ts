import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
	findDevicePlace,
	shouldFollowDevice,
} from "@/features/weather/devicePlace";
import { useLocationPermissionStore } from "@/features/weather/useLocationPermissionStore";
import {
	type PlaceSource,
	useWeatherStore,
} from "@/features/weather/useWeatherStore";
import { t } from "@/utils/i18n";
import { showErrorToast } from "@/utils/toast";

// The chip of the settings, ahead of the source while the position is not there yet
export function useDevicePlaceMode() {
	const source = useWeatherStore((state) => state.source);
	const status = useLocationPermissionStore((state) => state.status);
	const [mode, setMode] = useState<PlaceSource>(source);
	const [switching, setSwitching] = useState(false);
	const choiceVersion = useRef(0);

	// The chosen city stays until the position can replace it. Without one, the chip goes back to it
	const followDevice = useEffectEvent(async () => {
		const asked = choiceVersion.current;
		setSwitching(true);
		const place = await findDevicePlace();
		// A chip changed during the read drops it, so the last choice wins.
		// Closing the settings does not: the position asked for is still kept
		if (asked !== choiceVersion.current) return;
		setSwitching(false);
		if (place) return useWeatherStore.getState().chooseDevice(place);
		setMode("city");
		showErrorToast(t("weather.settings.positionFailed"));
	});

	// Granted from the app or back from the system settings: one path, one read
	useEffect(() => {
		choiceVersion.current++;
		setSwitching(false);
		if (shouldFollowDevice({ mode, status, source })) followDevice();
	}, [mode, status, source]);

	return { mode, setMode, switching };
}
