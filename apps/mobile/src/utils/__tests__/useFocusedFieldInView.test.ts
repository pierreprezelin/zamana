import { act, renderHook } from "@testing-library/react-native";
import { Keyboard, Platform, TextInput } from "react-native";
import { useFocusedFieldInView } from "@/utils/useFocusedFieldInView";

type Frame = { y: number; height: number };
const measured =
	({ y, height }: Frame) =>
	(callback: (x: number, y: number, w: number, h: number) => void) =>
		callback(0, y, 0, height);

let keyboardDidShow: (() => void) | undefined;
const remove = jest.fn();
const scrollTo = jest.fn();
// The visible area of the scroll view ends at 600, on the sticky bar
const scrollRef = {
	current: { scrollTo, measureInWindow: measured({ y: 100, height: 500 }) },
};

const focus = (field: Frame | null) =>
	jest
		.spyOn(TextInput.State, "currentlyFocusedInput")
		.mockReturnValue(
			(field && { measureInWindow: measured(field) }) as ReturnType<
				typeof TextInput.State.currentlyFocusedInput
			>,
		);

const setup = async (os: "ios" | "android" = "ios") => {
	jest.replaceProperty(Platform, "OS", os);
	const { result } = await renderHook(() =>
		useFocusedFieldInView(scrollRef as never),
	);
	return result.current;
};

const scrolled = async (offset: number) =>
	act(async () =>
		setupOnScroll?.({ nativeEvent: { contentOffset: { y: offset } } } as never),
	);
let setupOnScroll: ReturnType<typeof useFocusedFieldInView> | undefined;

beforeEach(() => {
	keyboardDidShow = undefined;
	scrollTo.mockReset();
	remove.mockReset();
	jest.spyOn(Keyboard, "addListener").mockImplementation((event, listener) => {
		if (event === "keyboardDidShow") keyboardDidShow = listener as () => void;
		return { remove } as unknown as ReturnType<typeof Keyboard.addListener>;
	});
});

describe("useFocusedFieldInView", () => {
	it("scrolls a field hidden under the sticky bar until its bottom border shows", async () => {
		setupOnScroll = await setup();
		await scrolled(200);
		focus({ y: 560, height: 48 });

		await act(async () => keyboardDidShow?.());

		expect(scrollTo).toHaveBeenCalledWith({ y: 209 });
	});

	it("leaves a field already in sight", async () => {
		setupOnScroll = await setup();
		focus({ y: 300, height: 48 });

		await act(async () => keyboardDidShow?.());

		expect(scrollTo).not.toHaveBeenCalled();
	});

	it("ignores a keyboard opened without a focused field", async () => {
		setupOnScroll = await setup();
		focus(null);

		await act(async () => keyboardDidShow?.());

		expect(scrollTo).not.toHaveBeenCalled();
	});

	// Android already scrolls the whole field into sight
	it("does nothing on Android", async () => {
		setupOnScroll = await setup("android");

		expect(keyboardDidShow).toBeUndefined();
		expect(setupOnScroll).toBeUndefined();
	});
});
