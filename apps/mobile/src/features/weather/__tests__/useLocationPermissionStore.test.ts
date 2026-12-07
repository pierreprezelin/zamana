import * as Location from "expo-location";
import { useLocationPermissionStore } from "@/features/weather/useLocationPermissionStore";

jest.mock("expo-location", () => ({
	getForegroundPermissionsAsync: jest.fn(),
	requestForegroundPermissionsAsync: jest.fn(),
}));

const mocked = Location as jest.Mocked<typeof Location>;

beforeEach(() => {
	useLocationPermissionStore.setState({ status: null, canAskAgain: true });
});

describe("useLocationPermissionStore", () => {
	it("keeps the known status when the system cannot ask", async () => {
		mocked.requestForegroundPermissionsAsync.mockRejectedValue(
			new Error("No activity"),
		);

		await expect(
			useLocationPermissionStore.getState().request(),
		).resolves.toBeUndefined();
		expect(mocked.requestForegroundPermissionsAsync).toHaveBeenCalled();
		expect(useLocationPermissionStore.getState().status).toBeNull();
	});

	// Granted straight from unknown would pass for the first read at launch, which reads no place
	it("reads the status before asking, so that a grant follows a known status", async () => {
		mocked.getForegroundPermissionsAsync.mockResolvedValue({
			status: "undetermined",
			canAskAgain: true,
		} as Location.LocationPermissionResponse);
		mocked.requestForegroundPermissionsAsync.mockResolvedValue({
			status: "granted",
			canAskAgain: true,
		} as Location.LocationPermissionResponse);
		const previousStatuses: unknown[] = [];
		const unsubscribe = useLocationPermissionStore.subscribe(
			(_state, previous) => previousStatuses.push(previous.status),
		);

		await useLocationPermissionStore.getState().request();
		unsubscribe();

		expect(useLocationPermissionStore.getState().status).toBe("granted");
		expect(previousStatuses).toEqual([null, "undetermined"]);
	});
});
