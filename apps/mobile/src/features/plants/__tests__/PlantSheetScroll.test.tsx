import { renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import type { SharedValue } from "react-native-reanimated";
import {
	PlantSheetScrollProvider,
	usePlantSheetScroll,
} from "@/features/plants/components/PlantSheetScroll";

jest.mock("expo-router", () => {
	const { useEffect } = jest.requireActual("react");
	return {
		useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
	};
});
jest.mock("react-native-reanimated", () => {
	const { useRef } = jest.requireActual("react");
	const sharedValue = (initial: number) => {
		let current = initial;
		return {
			get: () => current,
			set: (next: number) => {
				current = next;
			},
		};
	};
	return {
		useSharedValue: (initial: number) => {
			const ref = useRef(null);
			ref.current ??= sharedValue(initial);
			return ref.current;
		},
		useAnimatedScrollHandler: (handler: unknown) => handler,
		withTiming: (value: number) => value,
	};
});
jest.mock("@/components/TabBar", () => ({ INDICATOR_TIMING: {} }));

const headerScroll = () => {
	let current = 0;
	return {
		get: () => current,
		set: (next: number) => {
			current = next;
		},
	} as unknown as SharedValue<number>;
};

const scrollTo = (onScroll: unknown, y: number) =>
	(onScroll as (event: { contentOffset: { y: number } }) => void)({
		contentOffset: { y },
	});

describe("usePlantSheetScroll", () => {
	it("unfolds the header when the section shown stops scrolling, for good", async () => {
		const scrollY = headerScroll();
		const { result, rerender } = await renderHook(
			({ scrollable }: { scrollable: boolean }) =>
				usePlantSheetScroll({ scrollable }),
			{
				initialProps: { scrollable: true },
				wrapper: ({ children }: { children: ReactNode }) => (
					<PlantSheetScrollProvider value={{ scrollY, paddingTop: 0 }}>
						{children}
					</PlantSheetScrollProvider>
				),
			},
		);
		scrollTo(result.current.onScroll, 120);
		expect(scrollY.get()).toBe(120);

		await rerender({ scrollable: false });
		expect(scrollY.get()).toBe(0);

		// A care added again mounts a new list, scrolled to its top
		await rerender({ scrollable: true });
		expect(scrollY.get()).toBe(0);
	});

	it("brings back the position of the section shown again", async () => {
		const scrollY = headerScroll();
		const wrapper = ({ children }: { children: ReactNode }) => (
			<PlantSheetScrollProvider value={{ scrollY, paddingTop: 0 }}>
				{children}
			</PlantSheetScrollProvider>
		);
		const { result, rerender } = await renderHook(
			({ scrollable }: { scrollable: boolean }) =>
				usePlantSheetScroll({ scrollable }),
			{ initialProps: { scrollable: true }, wrapper },
		);
		scrollTo(result.current.onScroll, 120);
		await rerender({ scrollable: true });

		expect(scrollY.get()).toBe(120);
	});
});
