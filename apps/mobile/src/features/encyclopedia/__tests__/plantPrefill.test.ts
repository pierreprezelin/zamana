import {
	CURATED_PLANTS,
	curatedPlantNamed,
} from "@/features/encyclopedia/curatedPlants";
import type { Taxon } from "@/features/encyclopedia/inaturalist";
import {
	curatedCareValues,
	plantPrefill,
	prefillParams,
	suggestedType,
	suggestionCareValues,
	taxonFormValues,
	withIdentifiedPhoto,
} from "@/features/encyclopedia/plantPrefill";
import { initialFormState } from "@/features/plants/plantForm";
import {
	NAME_MAX_LENGTH,
	SCIENTIFIC_NAME_MAX_LENGTH,
} from "@/features/plants/plantSchema";

const photoUrl =
	"https://inaturalist-open-data.s3.amazonaws.com/photos/1/large.jpg";

describe("plantPrefill", () => {
	it("prefills everything known about a curated plant", () => {
		const [curated] = CURATED_PLANTS;
		if (!curated) throw new Error("No curated plant");
		const { taxonId, names, aliases, scientificName, ...care } = curated;

		const prefill = plantPrefill({
			taxonId: String(taxonId),
			name: "Monstera",
			scientificName: "Monstera deliciosa",
			type: "cactus",
			photoUrl,
		});

		expect(prefill).toEqual({
			isPartial: false,
			values: {
				...care,
				name: "Monstera",
				scientificName: "Monstera deliciosa",
				photoUri: photoUrl,
			},
		});
	});

	it("prefills the names, photo and guessed type of another plant", () => {
		expect(
			plantPrefill({
				taxonId: "999999999",
				name: "Cierge",
				scientificName: "Cereus jamacaru",
				type: "cactus",
				photoUrl,
			}),
		).toEqual({
			isPartial: true,
			values: {
				name: "Cierge",
				scientificName: "Cereus jamacaru",
				type: "cactus",
				photoUri: photoUrl,
			},
		});
	});

	it("ignores what a crafted link could slip in", () => {
		const prefill = plantPrefill({
			taxonId: "1.5",
			name: "Cierge",
			type: "rocket",
			photoUrl: "https://evil.example.com/photo.jpg",
		});

		expect(prefill).toEqual({ isPartial: true, values: { name: "Cierge" } });
	});

	it("only accepts photos served over https by iNaturalist", () => {
		const photoOf = (url: string) =>
			plantPrefill({ name: "Cierge", photoUrl: url })?.values.photoUri;

		expect(photoOf("http://static.inaturalist.org/photos/1/large.jpg")).toBe(
			undefined,
		);
		expect(photoOf("https://static.inaturalist.org/photos/1/large.jpg")).toBe(
			"https://static.inaturalist.org/photos/1/large.jpg",
		);
		expect(
			photoOf("https://static.inaturalist.org.evil.com/photos/1/large.jpg"),
		).toBe(undefined);
	});

	it("only credits a photo with a link to its iNaturalist page", () => {
		const creditOf = (photoPageUrl: string, url = photoUrl) =>
			plantPrefill({
				name: "Cierge",
				photoUrl: url,
				photoCredit: "(c) Jane",
				photoPageUrl,
			})?.values.photoCredit;

		expect(creditOf("https://www.inaturalist.org/photos/42")).toEqual({
			attribution: "(c) Jane",
			url: "https://www.inaturalist.org/photos/42",
		});
		expect(creditOf("https://evil.example.com/photos/42")).toBeUndefined();
		expect(creditOf("https://www.inaturalist.org/login")).toBeUndefined();
		expect(
			creditOf(
				"https://www.inaturalist.org/photos/42",
				"https://evil.com/a.jpg",
			),
		).toBeUndefined();
	});

	it("cuts the names to what the form accepts", () => {
		const prefill = plantPrefill({
			name: "a".repeat(NAME_MAX_LENGTH + 10),
			scientificName: "b".repeat(SCIENTIFIC_NAME_MAX_LENGTH + 10),
		});

		expect(prefill?.values.name).toHaveLength(NAME_MAX_LENGTH);
		expect(prefill?.values.scientificName).toHaveLength(
			SCIENTIFIC_NAME_MAX_LENGTH,
		);
	});

	it("prefills nothing when opened without a plant", () => {
		expect(plantPrefill({})).toBeNull();
		expect(plantPrefill({ name: ["a", "b"] })).toBeNull();
	});

	it("prefills the form from an encyclopedia plant", () => {
		const params = prefillParams({
			id: 999999999,
			name: "Cierge",
			scientificName: "Cereus jamacaru",
			family: "Cactaceae",
			guessedType: "cactus",
			photo: {
				thumbnailUrl: "small",
				largeUrl: photoUrl,
				attribution: "(c) Jane",
				pageUrl: "https://www.inaturalist.org/photos/1",
			},
		});

		expect(plantPrefill(params)?.values).toEqual({
			name: "Cierge",
			scientificName: "Cereus jamacaru",
			type: "cactus",
			photoUri: photoUrl,
			photoCredit: {
				attribution: "(c) Jane",
				url: "https://www.inaturalist.org/photos/1",
			},
		});
	});
});

describe("withIdentifiedPhoto", () => {
	const prefill = {
		isPartial: true,
		values: {
			name: "Monstera",
			photoUri: photoUrl,
			photoCredit: {
				attribution: "(c) Jane",
				url: "https://www.inaturalist.org/photos/1",
			},
		},
	};

	it("puts the identified photo in place of the encyclopedia one, without its credit", () => {
		expect(withIdentifiedPhoto(prefill, "file:///cache/mine.jpg")).toEqual({
			isPartial: true,
			values: {
				name: "Monstera",
				photoUri: "file:///cache/mine.jpg",
				photoCredit: null,
			},
		});
	});

	it("keeps the prefill without an identified photo", () => {
		expect(withIdentifiedPhoto(prefill, null)).toBe(prefill);
		expect(withIdentifiedPhoto(null, "file:///cache/mine.jpg")).toBeNull();
	});
});

describe("curatedCareValues", () => {
	it("gives none for another plant", () => {
		expect(curatedCareValues(999999999)).toBeNull();
	});

	it("leaves out a type the encyclopedia does not know", () => {
		const rainTree = CURATED_PLANTS.find((plant) => plant.type === null);
		if (!rainTree) throw new Error("No curated plant without a type");

		expect(curatedCareValues(rainTree.taxonId)).not.toHaveProperty("type");
	});
});

describe("taxonFormValues", () => {
	const monstera = CURATED_PLANTS.find(
		(plant) => plant.scientificName === "Monstera deliciosa",
	);
	if (!monstera) throw new Error("No Monstera");
	const { taxonId, names, aliases, scientificName, ...monsteraCare } = monstera;

	const encyclopediaPhoto = {
		thumbnailUrl: "small",
		largeUrl: photoUrl,
		attribution: "(c) Jane",
		pageUrl: "https://www.inaturalist.org/photos/1",
	};
	const encyclopediaCredit = {
		attribution: "(c) Jane",
		url: "https://www.inaturalist.org/photos/1",
	};
	const curatedTaxon: Taxon = {
		id: taxonId,
		name: "Monstera",
		scientificName: "Monstera deliciosa",
		family: null,
		photo: encyclopediaPhoto,
		guessedType: "foliage",
	};
	const otherTaxon: Taxon = {
		id: 999999999,
		name: "Cierge",
		scientificName: "Cereus jamacaru",
		family: null,
		photo: null,
		guessedType: "cactus",
	};
	const emptyForm = { type: null, photoUri: null, photoCredit: null };
	const userPhoto = "file:///documents/mine.jpg";
	const creating = { keepsSettings: false, keepsPhoto: false };
	const editing = { keepsSettings: true, keepsPhoto: true };
	const duplicating = { keepsSettings: true, keepsPhoto: false };

	it("prefills a curated plant with its names, type and needs", () => {
		expect(taxonFormValues(emptyForm, curatedTaxon, creating)).toEqual({
			...monsteraCare,
			name: "Monstera",
			scientificName: "Monstera deliciosa",
			photoUri: photoUrl,
			photoCredit: encyclopediaCredit,
		});
	});

	const {
		light,
		watering,
		temperature,
		humidity,
		toxic,
		outdoor,
		floweringSeasons,
		floweringType,
		lifespan,
	} = initialFormState(undefined, new Date());
	const defaultCare = {
		light,
		watering,
		temperature,
		humidity,
		toxic,
		outdoor,
		floweringSeasons,
		floweringType,
		lifespan,
	};

	it("prefills another plant with its names and guessed type, over the former suggestion", () => {
		expect(taxonFormValues(emptyForm, otherTaxon, creating)).toEqual({
			...defaultCare,
			name: "Cierge",
			scientificName: "Cereus jamacaru",
			type: "cactus",
			photoUri: null,
			photoCredit: null,
		});
	});

	it("keeps the user's own photo", () => {
		const values = taxonFormValues(
			{ ...emptyForm, photoUri: userPhoto },
			curatedTaxon,
			creating,
		);

		expect(values).not.toHaveProperty("photoUri");
		expect(values).not.toHaveProperty("photoCredit");
	});

	it("replaces the photo of a former suggestion, even with none", () => {
		const form = {
			...emptyForm,
			photoUri:
				"https://inaturalist-open-data.s3.amazonaws.com/photos/2/large.jpg",
			photoCredit: encyclopediaCredit,
		};

		expect(taxonFormValues(form, curatedTaxon, creating)).toMatchObject({
			photoUri: photoUrl,
			photoCredit: encyclopediaCredit,
		});
		expect(taxonFormValues(form, otherTaxon, creating)).toMatchObject({
			photoUri: null,
			photoCredit: null,
		});
	});

	it("only renames a plant being edited, its settings kept", () => {
		expect(
			taxonFormValues(
				{ ...emptyForm, type: "palm", photoUri: userPhoto },
				curatedTaxon,
				editing,
			),
		).toEqual({ name: "Monstera", scientificName: "Monstera deliciosa" });
	});

	it("fills the missing type and photo of a plant being edited", () => {
		expect(taxonFormValues(emptyForm, curatedTaxon, editing)).toEqual({
			name: "Monstera",
			scientificName: "Monstera deliciosa",
			type: "foliage",
			photoUri: photoUrl,
			photoCredit: encyclopediaCredit,
		});
	});

	it("leaves the names of a plant being edited when the suggestion has none", () => {
		expect(
			taxonFormValues(
				{ ...emptyForm, type: "palm", photoUri: userPhoto },
				{ ...otherTaxon, name: " ", scientificName: "" },
				editing,
			),
		).toStrictEqual({});
	});

	it("replaces the encyclopedia photo of a duplicated plant, not its settings", () => {
		const form = {
			type: "palm" as const,
			photoUri:
				"https://inaturalist-open-data.s3.amazonaws.com/photos/2/large.jpg",
			photoCredit: encyclopediaCredit,
		};

		expect(taxonFormValues(form, curatedTaxon, duplicating)).toEqual({
			name: "Monstera",
			scientificName: "Monstera deliciosa",
			photoUri: photoUrl,
			photoCredit: encyclopediaCredit,
		});
		expect(taxonFormValues(form, otherTaxon, duplicating)).toMatchObject({
			photoUri: null,
			photoCredit: null,
		});
	});

	it("keeps the encyclopedia photo of a plant being edited", () => {
		const values = taxonFormValues(
			{ ...emptyForm, photoUri: photoUrl, photoCredit: encyclopediaCredit },
			otherTaxon,
			editing,
		);

		expect(values).not.toHaveProperty("photoUri");
	});
});

describe("suggestionCareValues", () => {
	const curatedNamed = (scientificName: string) => {
		const plant = curatedPlantNamed(scientificName);
		if (!plant) throw new Error(`No ${scientificName}`);
		return plant;
	};
	const peaceLily = curatedNamed("Spathiphyllum wallisii");
	const monstera = curatedNamed("Monstera deliciosa");

	it("gives the needs of a curated species picked after an unknown one", () => {
		expect(suggestionCareValues(undefined, peaceLily)).toEqual(
			curatedCareValues(peaceLily.taxonId),
		);
	});

	it("replaces the needs of another curated species", () => {
		expect(suggestionCareValues(peaceLily.taxonId, monstera)).toEqual(
			curatedCareValues(monstera.taxonId),
		);
	});

	it("drops the needs of a curated species for an unknown one", () => {
		const { type, light, watering, temperature, humidity, toxic } =
			initialFormState(undefined, new Date());

		expect(suggestionCareValues(peaceLily.taxonId, undefined)).toMatchObject({
			type,
			light,
			watering,
			temperature,
			humidity,
			toxic,
		});
	});

	it("keeps the settings changed since the same plant was applied", () => {
		expect(suggestionCareValues(peaceLily.taxonId, peaceLily)).toEqual({});
	});

	it("keeps the settings of the form when no curated species filled them", () => {
		expect(suggestionCareValues(undefined, undefined)).toEqual({});
	});
});

describe("suggestedType", () => {
	const monstera = curatedPlantNamed("Monstera deliciosa");
	const orchid = curatedPlantNamed("Phalaenopsis");
	if (!monstera || !orchid) throw new Error("No curated plant");

	it("fills a missing type", () => {
		expect(suggestedType(null, undefined, orchid)).toBe("orchid");
	});

	it("follows the suggestions, back to none for an unknown species", () => {
		expect(suggestedType("orchid", orchid.taxonId, monstera)).toBe("foliage");
		expect(suggestedType("orchid", orchid.taxonId, undefined)).toBeNull();
	});

	it("keeps a type the user picked", () => {
		expect(suggestedType("cactus", undefined, orchid)).toBe("cactus");
		expect(suggestedType("cactus", orchid.taxonId, monstera)).toBe("cactus");
	});
});
