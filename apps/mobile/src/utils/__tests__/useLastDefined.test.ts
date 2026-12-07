import { renderHook } from "@testing-library/react-native";
import { useLastDefined } from "@/utils/useLastDefined";

describe("useLastDefined", () => {
	it("returns the value while it is defined", async () => {
		const { result, rerender } = await renderHook(
			({ value }: { value: string | undefined }) => useLastDefined(value),
			{ initialProps: { value: "history" } },
		);
		await rerender({ value: "care" });

		expect(result.current).toBe("care");
	});

	it("keeps the last value while it is undefined", async () => {
		const { result, rerender } = await renderHook(
			({ value }: { value: string | undefined }) => useLastDefined(value),
			{ initialProps: { value: "history" } },
		);
		await rerender({ value: undefined });

		expect(result.current).toBe("history");
	});

	it("is undefined until a value is defined", async () => {
		const { result } = await renderHook(() => useLastDefined(undefined));

		expect(result.current).toBeUndefined();
	});
});
