import { Storage } from "expo-sqlite/kv-store";

const mockSetTheme = jest.fn();
jest.mock("uniwind", () => ({ Uniwind: { setTheme: mockSetTheme } }));

const { useThemeStore } =
	require("@/features/theme/useThemeStore") as typeof import("@/features/theme/useThemeStore");

describe("useThemeStore", () => {
	it("follows the system theme by default", () => {
		expect(useThemeStore.getState().preference).toBe("system");
		expect(mockSetTheme).toHaveBeenLastCalledWith("system");
	});

	it("applies and saves the chosen theme", () => {
		useThemeStore.getState().setPreference("dark");

		expect(mockSetTheme).toHaveBeenLastCalledWith("dark");
		expect(Storage.getItemSync("theme")).toContain('"preference":"dark"');
	});

	it("restores the saved theme on launch", () => {
		Storage.setItemSync(
			"theme",
			JSON.stringify({ state: { preference: "light" }, version: 0 }),
		);

		useThemeStore.persist.rehydrate();

		expect(useThemeStore.getState().preference).toBe("light");
		expect(mockSetTheme).toHaveBeenLastCalledWith("light");
	});
});
