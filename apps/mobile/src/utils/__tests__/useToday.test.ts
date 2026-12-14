import { act, renderHook } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";
import { useToday } from "@/utils/useToday";

jest.mock("expo-router", () => ({ useIsFocused: () => true }));

describe("useToday", () => {
	afterEach(() => jest.useRealTimers());

	it("catches up with the date when the app comes back to the foreground", async () => {
		jest.useFakeTimers({ now: new Date(2026, 11, 7, 23, 0) });
		const listen = jest.spyOn(AppState, "addEventListener");
		const { result } = await renderHook(() => useToday());
		const onChange = listen.mock.calls.at(-1)?.[1] as (
			status: AppStateStatus,
		) => void;

		jest.setSystemTime(new Date(2026, 11, 8, 9, 0));
		await act(() => onChange("active"));

		expect(result.current).toBe("2026-12-08");
	});
});
