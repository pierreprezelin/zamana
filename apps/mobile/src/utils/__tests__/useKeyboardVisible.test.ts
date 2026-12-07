import { act, renderHook } from "@testing-library/react-native";
import { Keyboard, Platform } from "react-native";
import { useKeyboardVisible } from "@/utils/useKeyboardVisible";

const listeners = new Map<string, () => void>();
const remove = jest.fn();

beforeEach(() => {
	listeners.clear();
	remove.mockReset();
	jest.spyOn(Keyboard, "addListener").mockImplementation((event, listener) => {
		listeners.set(event, listener as () => void);
		return { remove } as unknown as ReturnType<typeof Keyboard.addListener>;
	});
	jest.spyOn(Keyboard, "isVisible").mockReturnValue(false);
});

describe("useKeyboardVisible", () => {
	it("starts from the current keyboard state", async () => {
		jest.mocked(Keyboard.isVisible).mockReturnValue(true);

		expect((await renderHook(() => useKeyboardVisible())).result.current).toBe(
			true,
		);
	});

	// iOS tells before the keyboard moves, so the layout follows it at once
	it("follows the keyboard as soon as iOS announces it", async () => {
		jest.replaceProperty(Platform, "OS", "ios");
		const { result } = await renderHook(() => useKeyboardVisible());

		await act(async () => listeners.get("keyboardWillShow")?.());
		expect(result.current).toBe(true);

		await act(async () => listeners.get("keyboardWillHide")?.());
		expect(result.current).toBe(false);
	});

	it("follows the keyboard once Android has moved it", async () => {
		jest.replaceProperty(Platform, "OS", "android");
		const { result } = await renderHook(() => useKeyboardVisible());

		await act(async () => listeners.get("keyboardDidShow")?.());
		expect(result.current).toBe(true);

		await act(async () => listeners.get("keyboardDidHide")?.());
		expect(result.current).toBe(false);
	});

	it("stops listening once unmounted", async () => {
		const { unmount } = await renderHook(() => useKeyboardVisible());
		await unmount();

		expect(remove).toHaveBeenCalledTimes(2);
	});
});
