import { act, renderHook } from "@testing-library/react-native";
import { PermissionStatus } from "expo-location";
import { findDevicePlace } from "@/features/weather/devicePlace";
import { useDevicePlaceMode } from "@/features/weather/useDevicePlaceMode";
import { useLocationPermissionStore } from "@/features/weather/useLocationPermissionStore";
import { useWeatherStore } from "@/features/weather/useWeatherStore";
import type { Place } from "@/features/weather/weatherTypes";
import { t } from "@/utils/i18n";
import { showErrorToast } from "@/utils/toast";

jest.mock("@/features/weather/devicePlace", () => ({
	...jest.requireActual("@/features/weather/devicePlace"),
	findDevicePlace: jest.fn(),
}));
jest.mock("@/utils/toast", () => ({ showErrorToast: jest.fn() }));

const findMock = findDevicePlace as jest.Mock;
const annecy = { name: "Annecy, France", latitude: 45.9, longitude: 6.1 };
const lyon = { name: "Lyon, France", latitude: 45.8, longitude: 4.8 };

// A position read the test answers when it wants
const pendingFind = () => {
	let answer: (place: Place | null) => void = () => {};
	findMock.mockReturnValueOnce(
		new Promise<Place | null>((resolve) => {
			answer = resolve;
		}),
	);
	return (place: Place | null) => act(async () => answer(place));
};

const renderWithCity = (status: PermissionStatus) => {
	useWeatherStore.setState({ source: "city", place: annecy });
	useLocationPermissionStore.setState({ status, canAskAgain: false });
	return renderHook(() => useDevicePlaceMode());
};

const choose = (
	result: { current: ReturnType<typeof useDevicePlaceMode> },
	mode: "device" | "city",
) => act(async () => result.current.setMode(mode));

beforeEach(() => {
	jest.clearAllMocks();
	findMock.mockReset();
});

describe("useDevicePlaceMode", () => {
	it("follows the position once granted back from the system settings", async () => {
		findMock.mockResolvedValue(lyon);
		const { result } = await renderWithCity(PermissionStatus.DENIED);
		await choose(result, "device");

		expect(findMock).not.toHaveBeenCalled();

		await act(async () => {
			useLocationPermissionStore.setState({ status: PermissionStatus.GRANTED });
		});

		expect(findMock).toHaveBeenCalledTimes(1);
		expect(useWeatherStore.getState()).toMatchObject({
			source: "device",
			place: lyon,
		});
		expect(result.current).toMatchObject({ mode: "device", switching: false });
	});

	it("goes back to the city with an error when no position is found", async () => {
		findMock.mockResolvedValue(null);
		const { result } = await renderWithCity(PermissionStatus.GRANTED);

		await choose(result, "device");

		expect(result.current.mode).toBe("city");
		expect(useWeatherStore.getState().place).toBe(annecy);
		expect(showErrorToast).toHaveBeenCalledWith(
			t("weather.settings.positionFailed"),
		);
	});

	it("shows the switch while the position is on its way", async () => {
		pendingFind();
		const { result } = await renderWithCity(PermissionStatus.GRANTED);

		await choose(result, "device");

		expect(result.current.switching).toBe(true);
	});

	it("keeps the city chosen back while the position was on its way", async () => {
		const answer = pendingFind();
		const { result } = await renderWithCity(PermissionStatus.GRANTED);
		await choose(result, "device");

		await choose(result, "city");
		await answer(lyon);

		expect(useWeatherStore.getState()).toMatchObject({
			source: "city",
			place: annecy,
		});
		expect(result.current).toMatchObject({ mode: "city", switching: false });
	});

	it("only answers the last switch when the chip changes quickly", async () => {
		const answerFirst = pendingFind();
		const answerLast = pendingFind();
		const { result } = await renderWithCity(PermissionStatus.GRANTED);
		await choose(result, "device");
		await choose(result, "city");
		await choose(result, "device");

		await answerFirst(null);

		expect(showErrorToast).not.toHaveBeenCalled();
		expect(result.current).toMatchObject({ mode: "device", switching: true });

		await answerLast(lyon);

		expect(useWeatherStore.getState().source).toBe("device");
		expect(result.current.switching).toBe(false);
	});

	it("keeps the position chosen when the settings close during the read", async () => {
		const answer = pendingFind();
		const { result, unmount } = await renderWithCity(PermissionStatus.GRANTED);
		await choose(result, "device");

		await act(async () => unmount());
		await answer(lyon);

		expect(useWeatherStore.getState()).toMatchObject({
			source: "device",
			place: lyon,
		});
	});
});
