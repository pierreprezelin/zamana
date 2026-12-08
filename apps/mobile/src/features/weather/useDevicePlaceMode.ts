import { useEffect, useEffectEvent, useState } from "react";
import {
	shouldFollowDevice,
	switchToDevicePlace,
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

	// The chosen city stays until the position can replace it. Without one, the chip goes back to it
	const followDevice = useEffectEvent(async () => {
		setSwitching(true);
		const found = await switchToDevicePlace().finally(() =>
			setSwitching(false),
		);
		if (!found) {
			setMode("city");
			showErrorToast(t("weather.settings.positionFailed"));
		}
	});

	// Granted from the app or back from the system settings: one path, one read
	useEffect(() => {
		if (shouldFollowDevice({ mode, status, source })) {
			followDevice();
		}
	}, [mode, status, source]);

	return { mode, setMode, switching };
}
