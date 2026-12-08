import { act, renderHook } from "@testing-library/react-native";
import { PermissionStatus } from "expo-location";
import { switchToDevicePlace } from "@/features/weather/devicePlace";
import { useDevicePlaceMode } from "@/features/weather/useDevicePlaceMode";
import { useLocationPermissionStore } from "@/features/weather/useLocationPermissionStore";
import { useWeatherStore } from "@/features/weather/useWeatherStore";
import { t } from "@/utils/i18n";
import { showErrorToast } from "@/utils/toast";

jest.mock("@/features/weather/devicePlace", () => ({
	...jest.requireActual("@/features/weather/devicePlace"),
	switchToDevicePlace: jest.fn(),
}));
jest.mock("@/utils/toast", () => ({ showErrorToast: jest.fn() }));

const switchMock = switchToDevicePlace as jest.Mock;
const annecy = { name: "Annecy, France", latitude: 45.9, longitude: 6.1 };

// A city chosen, then the position chip while it is still refused
const chooseDeviceWhileRefused = async () => {
	useWeatherStore.setState({ source: "city", place: annecy });
	useLocationPermissionStore.setState({
		status: PermissionStatus.DENIED,
		canAskAgain: false,
	});
	const hook = await renderHook(() => useDevicePlaceMode());
	await act(async () => hook.result.current.setMode("device"));
	return hook;
};

const grantFromSystemSettings = () =>
	act(async () => {
		useLocationPermissionStore.setState({ status: PermissionStatus.GRANTED });
	});

beforeEach(() => {
	jest.clearAllMocks();
	switchMock.mockReset();
});

describe("useDevicePlaceMode", () => {
	it("switches to the position once granted back from the system settings", async () => {
		switchMock.mockResolvedValue(true);
		const { result } = await chooseDeviceWhileRefused();

		expect(switchMock).not.toHaveBeenCalled();

		await grantFromSystemSettings();

		expect(switchMock).toHaveBeenCalledTimes(1);
		expect(result.current.mode).toBe("device");
		expect(result.current.switching).toBe(false);
	});

	it("goes back to the city with an error when no position is found", async () => {
		switchMock.mockResolvedValue(false);
		const { result } = await chooseDeviceWhileRefused();

		await grantFromSystemSettings();

		expect(result.current.mode).toBe("city");
		expect(showErrorToast).toHaveBeenCalledWith(
			t("weather.settings.positionFailed"),
		);
	});

	it("shows the switch while the position is on its way", async () => {
		switchMock.mockReturnValue(new Promise(() => {}));
		const { result } = await chooseDeviceWhileRefused();

		await grantFromSystemSettings();

		expect(result.current.switching).toBe(true);
	});
});
