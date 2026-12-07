import { Uniwind } from "uniwind";
import { z } from "zod";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { mergePersisted } from "@/utils/mergePersisted";
import { syncStorage } from "@/utils/syncStorage";

export type ThemePreference = "light" | "dark" | "system";

type ThemeState = {
	preference: ThemePreference;
	setPreference: (preference: ThemePreference) => void;
};

// Uniwind keeps its own theme: setting the native one directly can leave it stale
const applyTheme = (preference: ThemePreference) =>
	Uniwind.setTheme(preference);

export const useThemeStore = create<ThemeState>()(
	persist(
		(set) => ({
			preference: "system",
			setPreference: (preference) => {
				applyTheme(preference);
				set({ preference });
			},
		}),
		{
			name: "theme",
			storage: syncStorage,
			partialize: ({ preference }) => ({ preference }),
			merge: mergePersisted<ThemeState>({
				preference: z.enum(["light", "dark", "system"]),
			}),
			onRehydrateStorage: () => (state) => {
				if (state) applyTheme(state.preference);
			},
		},
	),
);
