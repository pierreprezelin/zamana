import {
	applySuggestion,
	duplicateFormState,
	firstErrorField,
	formErrors,
	initialFormState,
	isFormSection,
	toFormValues,
} from "@/features/plants/plantForm";
import {
	NAME_MAX_LENGTH,
	plantInputSchema,
	SCIENTIFIC_NAME_MAX_LENGTH,
} from "@/features/plants/plantSchema";

jest.mock("@/features/plants/plantPhoto", () => ({
	photoUri: (filename: string) => `file:///documents/plants/${filename}`,
}));

const now = new Date(2026, 9, 18);

const errorsOf = (overrides: Partial<ReturnType<typeof initialFormState>>) => {
	const result = plantInputSchema.safeParse(
		toFormValues({ ...initialFormState(undefined, now), ...overrides }),
	);
	return result.success ? {} : formErrors(result.error);
};

describe("plantForm", () => {
	it("starts a new plant with intermediate needs", () => {
		expect(initialFormState(undefined, now)).toMatchObject({
			name: "",
			photoUri: null,
			ageAmount: "",
			ageUnit: "year",
			light: 2,
			outdoor: false,
		});
	});

	it("prefills an existing plant", () => {
		const state = initialFormState(
			{
				...plantInputSchema.parse(
					toFormValues({ ...initialFormState(undefined, now), name: "Pothos" }),
				),
				id: "plant-1",
				photo: "photo.jpg",
				bornAt: "2026-05-18",
				createdAt: "",
				updatedAt: "",
				archivedAt: null,
				archiveReason: null,
			},
			now,
		);

		expect(state).toMatchObject({
			name: "Pothos",
			nickname: "",
			photoUri: "file:///documents/plants/photo.jpg",
			ageAmount: "5",
			ageUnit: "month",
		});
	});

	describe("duplicateFormState", () => {
		const source = {
			...plantInputSchema.parse(
				toFormValues({
					...initialFormState(undefined, now),
					nickname: "Gérard",
					name: "Monstera",
					origin: "cutting",
					acquiredAt: "2026-06-01",
					location: "bedroom",
					notes: "Près de la fenêtre",
					watering: 3,
				}),
			),
			id: "plant-1",
			photo: "photo.jpg",
			photoCredit: null,
			bornAt: "2026-05-18",
			createdAt: "",
			updatedAt: "",
			archivedAt: "2026-10-01T00:00:00.000Z",
			archiveReason: "given" as const,
		};

		it("copies every field but the nickname, the identity of the plant", () => {
			expect(duplicateFormState(source, now)).toMatchObject({
				nickname: "",
				name: "Monstera",
				origin: "cutting",
				acquiredAt: "2026-06-01",
				location: "bedroom",
				notes: "Près de la fenêtre",
				watering: 3,
				ageAmount: "5",
				photoUri: "file:///documents/plants/photo.jpg",
			});
		});
	});

	it("leaves the age empty when no amount is typed", () => {
		expect(
			toFormValues({ ...initialFormState(undefined, now), ageAmount: " " }).age,
		).toBeNull();
	});

	it("maps the errors to their fields", () => {
		expect(errorsOf({ name: "", ageAmount: "300" })).toEqual({
			name: "Le nom est obligatoire.",
			ageAmount: "L’âge doit être compris entre 1 et 100.",
		});
	});

	it("finds the first field in error from the top", () => {
		expect(firstErrorField({ notes: "x", ageAmount: "y", name: "z" })).toBe(
			"name",
		);
		expect(firstErrorField({})).toBeUndefined();
	});
});

describe("initialFormState with a prefill", () => {
	it("starts a new plant from the encyclopedia data", () => {
		const state = initialFormState(undefined, now, {
			name: "Cactus",
			type: "cactus",
			watering: 1,
			photoUri: "https://static.inaturalist.org/photos/1/large.jpg",
		});

		expect(state).toMatchObject({
			name: "Cactus",
			type: "cactus",
			watering: 1,
			light: 2,
			nickname: "",
			photoUri: "https://static.inaturalist.org/photos/1/large.jpg",
		});
	});
});

describe("photo credit", () => {
	it("keeps the credit of a plant photo through the form", () => {
		const photoCredit = {
			attribution: "(c) Jane",
			url: "https://www.inaturalist.org/photos/1",
		};
		const state = initialFormState(undefined, now, {
			name: "Cactus",
			photoUri: "https://static.inaturalist.org/photos/1/large.jpg",
			photoCredit,
		});

		expect(toFormValues(state).photoCredit).toEqual(photoCredit);
		expect(initialFormState(undefined, now).photoCredit).toBeNull();
	});
});

describe("isFormSection", () => {
	it("only opens a known section from a route parameter", () => {
		expect(isFormSection("needs")).toBe(true);
		expect(isFormSection("admin")).toBe(false);
		expect(isFormSection(undefined)).toBe(false);
	});
});

describe("applySuggestion", () => {
	const suggestion = {
		scientificName: "Monstera deliciosa",
		commonName: "Faux philodendron",
		score: 0.87,
	};

	it("fills the scientific name, and the common name while empty", () => {
		expect(
			applySuggestion({ name: "  ", scientificName: "" }, suggestion, {
				nameChosen: true,
			}),
		).toEqual({
			name: "Faux philodendron",
			scientificName: "Monstera deliciosa",
		});
	});

	it("keeps the common name the user typed", () => {
		expect(
			applySuggestion(
				{ name: "Ma monstera", scientificName: "Ficus" },
				suggestion,
				{ nameChosen: true },
			),
		).toEqual({ name: "Ma monstera", scientificName: "Monstera deliciosa" });
	});

	it("keeps an empty name when Pl@ntNet knows no common name", () => {
		expect(
			applySuggestion(
				{ name: "", scientificName: "" },
				{ ...suggestion, commonName: null },
				{ nameChosen: false },
			),
		).toEqual({ name: "", scientificName: "Monstera deliciosa" });
	});

	it("cuts the names to the form limits", () => {
		const long = {
			scientificName: "a".repeat(80),
			commonName: "b".repeat(80),
			score: 1,
		};

		expect(
			applySuggestion({ name: "", scientificName: "" }, long, {
				nameChosen: false,
			}),
		).toEqual({
			name: "b".repeat(NAME_MAX_LENGTH),
			scientificName: "a".repeat(SCIENTIFIC_NAME_MAX_LENGTH),
		});
	});

	it("falls back to the scientific name rather than emptying the name", () => {
		expect(
			applySuggestion(
				{ name: "Monstera", scientificName: "Monstera deliciosa" },
				{ scientificName: "Cereus jamacaru", commonName: null, score: 1 },
				{ nameChosen: false },
			).name,
		).toBe("Cereus jamacaru");
	});

	it("replaces a common name filled from a suggestion, even for a former photo", () => {
		expect(
			applySuggestion(
				{ name: "Plante araignée", scientificName: "Chlorophytum comosum" },
				suggestion,
				{ nameChosen: false },
			),
		).toEqual({
			name: "Faux philodendron",
			scientificName: "Monstera deliciosa",
		});
	});
});
