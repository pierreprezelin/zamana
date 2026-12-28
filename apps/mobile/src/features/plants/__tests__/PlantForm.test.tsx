import {
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react-native";
import { curatedPlantNamed } from "@/features/encyclopedia/curatedPlants";
import {
	curatedCareValues,
	type PlantPrefill,
	plantPrefill,
} from "@/features/encyclopedia/plantPrefill";
import type { Suggestion } from "@/features/identification/plantnet";
import { PlantForm } from "@/features/plants/components/PlantForm";
import { t } from "@/utils/i18n";

let mockSuggestions: Suggestion[] = [];
const mockCreatePlant = jest.fn();

jest.mock("uniwind", () => ({
	withUniwind: (component: unknown) => component,
	useCSSVariable: () => "",
}));
jest.mock("@/features/identification/useIdentify", () => ({
	useIdentify: () => ({
		enabled: true,
		identifying: false,
		identify: async () => mockSuggestions,
	}),
}));
jest.mock("@/features/encyclopedia/useNameSuggestions", () => ({
	useNameSuggestions: () => ({ taxa: [], loading: false, noResult: false }),
}));
jest.mock("@/features/plants/plantPhoto", () => ({
	...jest.requireActual("@/features/plants/plantPhoto"),
	savePhoto: async () => "saved.jpg",
}));
jest.mock("@/features/plants/usePlantStore", () => ({
	usePlantStore: (selector: (state: object) => unknown) =>
		selector({ createPlant: mockCreatePlant, updatePlant: jest.fn() }),
}));
jest.mock("expo-router", () => ({
	router: { back: jest.fn(), dismissTo: jest.fn(), push: jest.fn() },
}));
jest.mock("@/components/KeyboardFormLayout", () => {
	const { View } = jest.requireActual("react-native");
	return {
		__esModule: true,
		default: ({ children, actions }: Record<string, React.ReactNode>) => (
			<View>
				{children}
				{actions}
			</View>
		),
	};
});
jest.mock("@gorhom/bottom-sheet", () => ({ BottomSheetTextInput: () => null }));
jest.mock("@/components/ionicons", () => ({ Ionicons: () => null }));
jest.mock("@/components/Pressable", () => ({
	__esModule: true,
	default: jest.requireActual("react-native").Pressable,
}));
jest.mock("@/components/AccordionSection", () => () => null);
jest.mock("@/components/SegmentedControl", () => () => null);
jest.mock("@/components/ToggleRow", () => () => null);
jest.mock("@/components/SelectField", () => () => null);
jest.mock("@/components/DateField", () => () => null);
jest.mock("@/features/plants/components/PhotoPicker", () => ({
	PhotoPicker: () => null,
}));
jest.mock("@/features/plants/components/NameSuggestions", () => ({
	NameSuggestions: () => null,
}));
jest.mock("@/features/plants/components/HelpSheet", () => ({
	HelpSheet: () => null,
}));
jest.mock("@/features/plants/components/DeletePlantSheet", () => ({
	DeletePlantSheet: () => null,
}));
jest.mock("react-native-safe-area-context", () => ({
	useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const PHOTO = "file:///cache/mine.jpg";
const PEACE_LILY = {
	scientificName: "Spathiphyllum wallisii",
	commonName: "Spathiphyllum",
	score: 0.6,
};
const UNKNOWN = {
	scientificName: "Spathiphyllum blandum",
	commonName: "Fleur de lune",
	score: 0.3,
};
const peaceLilyCare = curatedCareValues(
	curatedPlantNamed(PEACE_LILY.scientificName)?.taxonId ?? 0,
);

const identify = async (
	prefill: PlantPrefill | null,
	suggestions: Suggestion[],
) => {
	mockSuggestions = suggestions;
	await render(
		<PlantForm
			title="Ajouter"
			prefill={{
				isPartial: false,
				...prefill,
				values: { ...prefill?.values, photoUri: PHOTO, photoCredit: null },
			}}
		/>,
	);
	await fireEvent.press(screen.getByText(t("identification.identifyPhoto")));
	await screen.findByText(new RegExp(suggestions[0]?.scientificName ?? ""));
};

const pick = ({ scientificName }: Suggestion) =>
	fireEvent.press(screen.getByText(new RegExp(scientificName)));

const savedPlant = async () => {
	await fireEvent.press(screen.getByText(t("plant.form.add")));
	await waitFor(() => expect(mockCreatePlant).toHaveBeenCalled());
	return mockCreatePlant.mock.calls[0][0];
};

const monsteraPage = plantPrefill({
	taxonId: String(curatedPlantNamed("Monstera deliciosa")?.taxonId),
	name: "Monstera",
	scientificName: "Monstera deliciosa",
});

describe("PlantForm identification", () => {
	beforeEach(() => {
		mockCreatePlant.mockReset();
	});

	it("follows the chosen suggestion with the name and needs of a new plant", async () => {
		await identify(null, [UNKNOWN, PEACE_LILY]);
		await pick(PEACE_LILY);

		expect(await savedPlant()).toMatchObject({
			...peaceLilyCare,
			name: "Spathiphyllum",
			scientificName: "Spathiphyllum wallisii",
		});
	});

	it("replaces the name and needs that came from the encyclopedia", async () => {
		await identify(monsteraPage, [PEACE_LILY]);

		expect(await savedPlant()).toMatchObject({
			...peaceLilyCare,
			name: "Spathiphyllum",
		});
	});

	it("keeps the name the user typed", async () => {
		await identify(null, [PEACE_LILY, UNKNOWN]);
		await fireEvent.changeText(
			screen.getByLabelText(t("plant.form.name")),
			"Ma plante",
		);
		await pick(UNKNOWN);

		expect((await savedPlant()).name).toBe("Ma plante");
	});

	describe("of a duplicated plant", () => {
		const tuned = {
			light: 3,
			watering: 3,
			outdoor: true,
			type: "palm",
		} as const;
		const duplicate: PlantPrefill = {
			isPartial: false,
			duplicated: true,
			values: {
				...tuned,
				name: "Monstera",
				scientificName: "Monstera deliciosa",
			},
		};

		it("keeps the name and settings, offering the encyclopedia needs", async () => {
			await identify(duplicate, [PEACE_LILY]);

			expect(
				screen.getByText(t("plant.form.suggestion.settingsKept")),
			).toBeTruthy();
			expect(await savedPlant()).toMatchObject({
				...tuned,
				name: "Monstera",
				scientificName: "Spathiphyllum wallisii",
			});
		});

		it("keeps the settings for an unknown species, asking to check them", async () => {
			await identify(duplicate, [UNKNOWN]);

			expect(screen.getByText(t("encyclopedia.limitedInfo"))).toBeTruthy();

			expect(await savedPlant()).toMatchObject(tuned);
		});
	});
});
