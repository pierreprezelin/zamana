import {
	type CuratedPlant,
	curatedPlant,
} from "@/features/encyclopedia/curatedPlants";
import {
	isInaturalistPhoto,
	type Taxon,
} from "@/features/encyclopedia/inaturalist";
import {
	initialFormState,
	type PlantFormState,
} from "@/features/plants/plantForm";
import {
	isInaturalistPhotoPage,
	NAME_MAX_LENGTH,
	PHOTO_CREDIT_MAX_LENGTH,
	PLANT_TYPES,
	type PlantType,
	SCIENTIFIC_NAME_MAX_LENGTH,
} from "@/features/plants/plantSchema";
import { isOneOf } from "@/utils/isOneOf";

type RouteParam = string | string[] | undefined;

export type PrefillParams = {
	taxonId?: RouteParam;
	name?: RouteParam;
	scientificName?: RouteParam;
	type?: RouteParam;
	photoUrl?: RouteParam;
	photoCredit?: RouteParam;
	photoPageUrl?: RouteParam;
};

// What the encyclopedia knows of a plant's care, everything but its names.
// An unknown type is left out, not to erase the one of the form
export const curatedCareValues = (taxonId: number) => {
	const plant = curatedPlant(taxonId);
	if (!plant) return null;
	const { taxonId: _, names, aliases, scientificName, type, ...care } = plant;
	return type ? { ...care, type } : care;
};

export type PlantPrefill = {
	values: Partial<PlantFormState>;
	isPartial: boolean;
	// The settings are those the user gave the plant copied, not the encyclopedia's
	duplicated?: true;
};

const text = (param: RouteParam) =>
	typeof param === "string" && param.trim() ? param.trim() : undefined;

const isPlantType = (value: string | undefined): value is PlantType =>
	isOneOf(PLANT_TYPES, value);

const withoutUndefined = <T extends object>(values: T) =>
	Object.fromEntries(
		Object.entries(values).filter(([, value]) => value !== undefined),
	) as Partial<T>;

export const prefillParams = (taxon: Taxon) => ({
	taxonId: String(taxon.id),
	name: taxon.name,
	scientificName: taxon.scientificName,
	...(taxon.guessedType && { type: taxon.guessedType }),
	...(taxon.photo && {
		photoUrl: taxon.photo.largeUrl,
		photoCredit: taxon.photo.attribution,
		photoPageUrl: taxon.photo.pageUrl,
	}),
});

// The route parameters may come from a crafted link: only valid values are kept
export const plantPrefill = (params: PrefillParams): PlantPrefill | null => {
	const name = text(params.name)?.slice(0, NAME_MAX_LENGTH);
	if (!name) return null;

	const care = curatedCareValues(Number(text(params.taxonId)));
	const type = text(params.type);
	const photoUrl = isInaturalistPhoto(text(params.photoUrl))
		? text(params.photoUrl)
		: undefined;
	const attribution = text(params.photoCredit)?.slice(
		0,
		PHOTO_CREDIT_MAX_LENGTH,
	);
	const photoPageUrl = text(params.photoPageUrl);

	const known = withoutUndefined({
		name,
		scientificName: text(params.scientificName)?.slice(
			0,
			SCIENTIFIC_NAME_MAX_LENGTH,
		),
		type: isPlantType(type) ? type : undefined,
		photoUri: photoUrl,
		photoCredit:
			photoUrl && attribution && isInaturalistPhotoPage(photoPageUrl)
				? { attribution, url: photoPageUrl as string }
				: undefined,
	});

	if (!care) return { isPartial: true, values: known };

	return { isPartial: false, values: { ...known, ...care } };
};

// The user's own photo of the plant, identified by Pl@ntNet, beats the encyclopedia one
export const withIdentifiedPhoto = (
	prefill: PlantPrefill | null,
	photoUri: string | null,
): PlantPrefill | null =>
	prefill && photoUri
		? {
				...prefill,
				values: { ...prefill.values, photoUri, photoCredit: null },
			}
		: prefill;

// A new plant drops what a former suggestion filled in
const careOfNoSuggestion = (): Partial<PlantFormState> => {
	const {
		type,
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
	return {
		type,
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
};

// The settings of the form are the user's own unless a curated plant filled them: an unknown species keeps them
export const suggestionCareValues = (
	appliedTaxonId: number | undefined,
	plant: CuratedPlant | undefined,
): Partial<PlantFormState> => {
	if (plant?.taxonId === appliedTaxonId) return {};
	return {
		...(appliedTaxonId !== undefined && careOfNoSuggestion()),
		...(plant && curatedCareValues(plant.taxonId)),
	};
};

// For a plant saved without a type: only one filled from a former suggestion is replaced
export const suggestedType = (
	type: PlantType | null,
	appliedTaxonId: number | undefined,
	plant: CuratedPlant | undefined,
) => {
	const formerType =
		appliedTaxonId === undefined ? null : curatedPlant(appliedTaxonId)?.type;
	return type === null || type === formerType ? (plant?.type ?? null) : type;
};

type FormBeforeSuggestion = Pick<
	PlantFormState,
	"type" | "photoUri" | "photoCredit"
>;

// A photo with a credit came from the encyclopedia, so another suggestion may replace it.
// A plant being edited or duplicated only gets its names, and what it misses: its settings may have been tuned
export const taxonFormValues = (
	form: FormBeforeSuggestion,
	taxon: Taxon,
	{
		keepsSettings,
		keepsPhoto,
	}: { keepsSettings: boolean; keepsPhoto: boolean },
): Partial<PlantFormState> => {
	const { photoUri, photoCredit, ...values } =
		plantPrefill(prefillParams(taxon))?.values ?? {};
	const photoReplaceable =
		!form.photoUri || (!keepsPhoto && form.photoCredit !== null);
	const photo = photoReplaceable
		? { photoUri: photoUri ?? null, photoCredit: photoCredit ?? null }
		: {};

	if (!keepsSettings) return { ...careOfNoSuggestion(), ...values, ...photo };
	return {
		...withoutUndefined({
			name: values.name,
			scientificName: values.scientificName,
		}),
		...(form.type === null && values.type && { type: values.type }),
		...((photoUri || !keepsPhoto) && photo),
	};
};
