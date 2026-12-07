import * as Location from "expo-location";
import { roundCoordinate } from "@/features/weather/openMeteo";
import { useLocationPermissionStore } from "@/features/weather/useLocationPermissionStore";
import {
	type PlaceSource,
	samePlace,
	useWeatherStore,
} from "@/features/weather/useWeatherStore";
import type { Place } from "@/features/weather/weatherTypes";

// Stands for the town until it can be looked up
const positionName = (latitude: number, longitude: number) =>
	`${latitude}, ${longitude}`;

const placeName = async (latitude: number, longitude: number) => {
	const [address] = await Location.reverseGeocodeAsync({
		latitude,
		longitude,
	}).catch(() => []);
	const name = [address?.city, address?.country].filter(Boolean).join(", ");
	return name || positionName(latitude, longitude);
};

const POSITION_TIMEOUT_MS = 10_000;

// Without a fix, the system can wait for one forever
const currentPosition = () =>
	new Promise<Location.LocationObject>((resolve, reject) => {
		const timer = setTimeout(
			() => reject(new Error("No position in time")),
			POSITION_TIMEOUT_MS,
		);
		Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low })
			.then(resolve, reject)
			.finally(() => clearTimeout(timer));
	});

// Rounded like what is sent to the weather service, or null without the permission
const readPosition = async () => {
	await useLocationPermissionStore.getState().refresh();
	if (useLocationPermissionStore.getState().status !== "granted") return null;
	const position =
		(await Location.getLastKnownPositionAsync()) ?? (await currentPosition());
	return {
		latitude: roundCoordinate(position.coords.latitude),
		longitude: roundCoordinate(position.coords.longitude),
	};
};

const withName = async ({
	latitude,
	longitude,
}: Pick<Place, "latitude" | "longitude">): Promise<Place> => ({
	name: await placeName(latitude, longitude),
	latitude,
	longitude,
});

const readDevicePlace = async () => {
	if (useWeatherStore.getState().source !== "device") return;
	const position = await readPosition();
	if (!position) return;
	const known = useWeatherStore.getState().place;
	// Same named place: no new geocoding, no write, no refetch
	const unnamed =
		known?.name === positionName(position.latitude, position.longitude);
	if (samePlace(known, position) && !unnamed) return;
	const place = await withName(position);
	if (samePlace(known, place) && place.name === known?.name) return;
	useWeatherStore.getState().setDevicePlace(place);
};

let pending: Promise<void> | undefined;
let queued: Promise<void> | undefined;

// The launch, a granted permission and the settings can ask at the same time.
// A read already on its way may have started before the permission or the source changed:
// one more read follows it, and finds the same place without naming it again
export const refreshDevicePlace = (): Promise<void> => {
	if (pending) {
		queued ??= pending
			.catch(() => undefined)
			.then(() => {
				queued = undefined;
				return refreshDevicePlace();
			});
		return queued;
	}
	pending = readDevicePlace().finally(() => {
		pending = undefined;
	});
	return pending;
};

// The chosen city stays until the position can replace it. False when none was found
export const switchToDevicePlace = async () => {
	const position = await readPosition().catch(() => null);
	if (!position) return false;
	useWeatherStore.getState().chooseDevice(await withName(position));
	return true;
};

// The position chosen in the settings, once the permission allows it, from the app or the system settings
export const shouldFollowDevice = ({
	mode,
	status,
	source,
}: {
	mode: PlaceSource;
	status: Location.PermissionStatus | null;
	source: PlaceSource;
}) => mode === "device" && status === "granted" && source !== "device";
