import { useBottomSheetModal } from "@gorhom/bottom-sheet";
import { renderHook } from "@testing-library/react-native";
import { BackHandler } from "react-native";
import { useSheetBackHandler } from "@/utils/useSheetBackHandler";

jest.mock("@gorhom/bottom-sheet", () => ({ useBottomSheetModal: jest.fn() }));

const dismiss = jest.fn();
const remove = jest.fn();
const addEventListener = jest.spyOn(BackHandler, "addEventListener");

const pressBack = () => {
	const [, handler] = addEventListener.mock.lastCall ?? [];
	return (handler as (() => boolean) | undefined)?.();
};

beforeEach(() => {
	jest.clearAllMocks();
	addEventListener.mockReturnValue({ remove });
	jest
		.mocked(useBottomSheetModal)
		.mockReturnValue({ dismiss, dismissAll: jest.fn() });
});

describe("useSheetBackHandler", () => {
	it("closes a closable sheet instead of leaving the screen", async () => {
		await renderHook(() => useSheetBackHandler(true));

		expect(pressBack()).toBe(true);
		expect(dismiss).toHaveBeenCalledTimes(1);
	});

	it("keeps a locked sheet open, without leaving the screen", async () => {
		await renderHook(() => useSheetBackHandler(false));

		expect(pressBack()).toBe(true);
		expect(dismiss).not.toHaveBeenCalled();
	});

	it("gives the back button back to the screen once the sheet is gone", async () => {
		const { unmount } = await renderHook(() => useSheetBackHandler(true));
		expect(remove).not.toHaveBeenCalled();

		await unmount();

		expect(remove).toHaveBeenCalledTimes(1);
	});
});
