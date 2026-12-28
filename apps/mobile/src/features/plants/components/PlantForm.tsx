import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { router } from "expo-router";
import { type ComponentRef, type ReactNode, useRef, useState } from "react";
import { View } from "react-native";
import type { KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";
import Toast from "react-native-toast-message";
import AccordionSection from "@/components/AccordionSection";
import Button from "@/components/Button";
import CharacterCount, { isNearLimit } from "@/components/CharacterCount";
import DateField from "@/components/DateField";
import FieldInput from "@/components/FieldInput";
import FieldLabel from "@/components/FieldLabel";
import { Ionicons } from "@/components/ionicons";
import KeyboardFormLayout from "@/components/KeyboardFormLayout";
import Pressable from "@/components/Pressable";
import SegmentedControl from "@/components/SegmentedControl";
import SelectField from "@/components/SelectField";
import Text from "@/components/Text";
import ToggleRow from "@/components/ToggleRow";
import { LimitedInfoNote } from "@/features/encyclopedia/components/LimitedInfoNote";
import {
	type CuratedPlant,
	curatedPlant,
	curatedPlantNamed,
} from "@/features/encyclopedia/curatedPlants";
import type { Taxon } from "@/features/encyclopedia/inaturalist";
import {
	curatedCareValues,
	type PlantPrefill,
	suggestedType,
	suggestionCareValues,
	taxonFormValues,
} from "@/features/encyclopedia/plantPrefill";
import { useNameSuggestions } from "@/features/encyclopedia/useNameSuggestions";
import { PhotoIdentification } from "@/features/identification/components/PhotoIdentification";
import type { Suggestion } from "@/features/identification/plantnet";
import { resolveBornAt } from "@/features/plants/age";
import { AppliedSuggestionNote } from "@/features/plants/components/AppliedSuggestionNote";
import { DeletePlantSheet } from "@/features/plants/components/DeletePlantSheet";
import { HelpSheet } from "@/features/plants/components/HelpSheet";
import { NameSuggestions } from "@/features/plants/components/NameSuggestions";
import { PhotoPicker } from "@/features/plants/components/PhotoPicker";
import {
	applySuggestion,
	type FormErrors,
	type FormField,
	type FormSection,
	firstErrorField,
	formErrors,
	initialFormState,
	type PlantFormState,
	SECTION_FIELDS,
	toFormValues,
} from "@/features/plants/plantForm";
import { displayName } from "@/features/plants/plantLabels";
import {
	ageUnitOptions,
	floweringTypeHelp,
	floweringTypeOptions,
	lifespanHelp,
	lifespanOptions,
	locationOptions,
	needs,
	originOptions,
	plantTypeOptions,
	seasonOptions,
} from "@/features/plants/plantOptions";
import { deletePhoto, savePhoto } from "@/features/plants/plantPhoto";
import {
	NAME_MAX_LENGTH,
	NICKNAME_MAX_LENGTH,
	NOTES_MAX_LENGTH,
	type Plant,
	plantInputSchema,
	SCIENTIFIC_NAME_MAX_LENGTH,
} from "@/features/plants/plantSchema";
import { usePlantStore } from "@/features/plants/usePlantStore";
import { outdoorHelper } from "@/features/weather/weatherLabels";
import { errorFeedback, successFeedback } from "@/utils/haptics";
import { t } from "@/utils/i18n";
import { showErrorToast } from "@/utils/toast";

type ViewRef = ComponentRef<typeof View>;

const LEVEL_VALUES = ["1", "2", "3"] as const;
const SCROLL_MARGIN = 16;

type LabeledFieldProps = {
	label: string;
	helper?: string;
	helperClassName?: string;
	onInfoPress?: () => void;
	fieldRef?: (view: ViewRef | null) => void;
	counter?: { length: number; max: number };
	children: ReactNode;
};

function LabeledField({
	label,
	helper,
	helperClassName = "text-muted",
	onInfoPress,
	fieldRef,
	counter,
	children,
}: LabeledFieldProps) {
	return (
		<View ref={fieldRef}>
			<View className="flex-row items-end justify-between gap-2">
				<View className="flex-row items-center gap-1.5">
					<FieldLabel>{label}</FieldLabel>
					{onInfoPress && (
						<Pressable
							accessibilityRole="button"
							accessibilityLabel={t("common.learnMore", { label })}
							pressedOpacity={0.5}
							hitSlop={13}
							onPress={onInfoPress}
							className="mb-2"
						>
							<Ionicons
								name="information-circle-outline"
								size={18}
								className="text-foreground"
							/>
						</Pressable>
					)}
				</View>
				{counter && isNearLimit(counter.length, counter.max) && (
					<CharacterCount {...counter} className="mb-2" />
				)}
			</View>
			{children}
			{helper && (
				<Text className={`mt-2 text-xs ${helperClassName}`}>{helper}</Text>
			)}
		</View>
	);
}

type PlantFormProps = {
	title: string;
	plant?: Plant;
	// Opened from a shortcut to one setting, like the outdoor toggle of a weather alert
	openSection?: FormSection;
	prefill?: PlantPrefill | null;
};

export function PlantForm({
	title,
	plant,
	openSection,
	prefill,
}: PlantFormProps) {
	const createPlant = usePlantStore((state) => state.createPlant);
	const updatePlant = usePlantStore((state) => state.updatePlant);
	const [initialState] = useState(() =>
		initialFormState(plant, new Date(), prefill?.values),
	);
	const [form, setForm] = useState(initialState);
	const [errors, setErrors] = useState<FormErrors>({});
	const [saving, setSaving] = useState(false);
	const [expanded, setExpanded] = useState<Record<FormSection, boolean>>({
		details: openSection === "details",
		needs: openSection === "needs",
		lifecycle: openSection === "lifecycle",
		notes: openSection === "notes",
	});
	const [help, setHelp] = useState(floweringTypeHelp);
	// Only what the user typed is searched, not a picked or prefilled name
	const [nameQuery, setNameQuery] = useState("");
	const [nameFocused, setNameFocused] = useState(false);
	const nameSuggestions = useNameSuggestions(nameFocused ? nameQuery : "");
	const [renamedTo, setRenamedTo] = useState<number | null>(null);
	const [needsAppliedFor, setNeedsAppliedFor] = useState<number | null>(null);
	const [limitedInfo, setLimitedInfo] = useState(prefill?.isPartial ?? false);
	// Another species only renames a saved or duplicated plant: its settings may have been tuned
	const keepsSettings = plant !== undefined || prefill?.duplicated === true;
	// The curated plant whose needs fill the form
	const appliedTaxonId = useRef(
		prefill && !prefill.isPartial && !keepsSettings
			? curatedPlantNamed(initialState.scientificName)?.taxonId
			: undefined,
	);
	// The user's own name, not one filled by the encyclopedia or an identification
	const nameChosen = useRef(keepsSettings);
	const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
	const contentRef = useRef<ViewRef>(null);
	const fieldRefs = useRef<Partial<Record<FormField, ViewRef | null>>>({});
	const helpSheetRef = useRef<BottomSheetModal>(null);
	const deleteSheetRef = useRef<BottomSheetModal>(null);

	const update = <K extends FormField>(field: K, value: PlantFormState[K]) => {
		setForm((current) => ({ ...current, [field]: value }));
		setErrors((current) => ({ ...current, [field]: undefined }));
	};

	const showAppliedSpecies = (curated: CuratedPlant | undefined) => {
		setErrors((current) => ({
			...current,
			name: undefined,
			type: undefined,
			scientificName: undefined,
		}));
		appliedTaxonId.current = curated?.taxonId;
		setRenamedTo(keepsSettings && curated ? curated.taxonId : null);
		if (!plant) setLimitedInfo(!curated);
	};

	const pickSuggestion = (taxon: Taxon) => {
		setForm((current) => ({
			...current,
			...taxonFormValues(current, taxon, {
				keepsSettings,
				keepsPhoto: plant !== undefined,
			}),
		}));
		setNameQuery("");
		nameChosen.current = false;
		showAppliedSpecies(curatedPlant(taxon.id));
	};

	const applyIdentification = (suggestion: Suggestion) => {
		const curated = curatedPlantNamed(suggestion.scientificName);
		const formerTaxonId = appliedTaxonId.current;
		const nameToKeep = { nameChosen: nameChosen.current };
		setForm((current) => ({
			...current,
			...(!keepsSettings && suggestionCareValues(formerTaxonId, curated)),
			...(keepsSettings &&
				!initialState.type && {
					type: suggestedType(current.type, formerTaxonId, curated),
				}),
			...applySuggestion(current, suggestion, nameToKeep),
		}));
		showAppliedSpecies(curated);
	};

	const applyEncyclopediaNeeds = (taxonId: number) => {
		setForm((current) => ({ ...current, ...curatedCareValues(taxonId) }));
		setErrors((current) => ({ ...current, type: undefined }));
		setNeedsAppliedFor(taxonId);
	};

	const fieldRef = (field: FormField) => (view: ViewRef | null) => {
		fieldRefs.current[field] = view;
	};

	const toggleSection = (section: FormSection) =>
		setExpanded((current) => ({ ...current, [section]: !current[section] }));

	const showHelp = (content: typeof help) => {
		setHelp(content);
		helpSheetRef.current?.present();
	};

	const scrollToField = (field: FormField) =>
		// Waits for the sections opened by the errors to be laid out
		requestAnimationFrame(() => {
			const content = contentRef.current;
			if (!content) return;
			fieldRefs.current[field]?.measureLayout(content, (_x, y) =>
				scrollRef.current?.scrollTo({ y: Math.max(y - SCROLL_MARGIN, 0) }),
			);
		});

	const showErrors = (newErrors: FormErrors) => {
		setErrors(newErrors);
		setExpanded((current) => {
			const next = { ...current };
			for (const section of Object.keys(SECTION_FIELDS) as FormSection[]) {
				if (SECTION_FIELDS[section].some((field) => newErrors[field])) {
					next[section] = true;
				}
			}
			return next;
		});
		const firstField = firstErrorField(newErrors);
		if (firstField) scrollToField(firstField);
	};

	const submit = async () => {
		const result = plantInputSchema.safeParse(toFormValues(form));
		if (!result.success) {
			errorFeedback();
			showErrors(formErrors(result.error));
			return;
		}

		setSaving(true);
		// Written before the database: removed again if the plant fails to save
		let unsavedPhoto: string | null = null;
		try {
			const { age, ...input } = result.data;
			let photoFailed = false;
			const storePhoto = async (uri: string) => {
				if (uri !== initialState.photoUri) return savePhoto(uri);
				// A prefilled photo (the encyclopedia's, a duplicated plant's) must not block the plant
				try {
					return await savePhoto(uri);
				} catch {
					photoFailed = true;
					return null;
				}
			};
			const photoChanged = !plant || form.photoUri !== initialState.photoUri;
			const photo = photoChanged
				? form.photoUri && (await storePhoto(form.photoUri))
				: plant.photo;
			if (photoChanged) unsavedPhoto = photo;
			const data = {
				...input,
				photo,
				photoCredit: photo ? input.photoCredit : null,
				bornAt: resolveBornAt(age, plant?.bornAt ?? null, new Date()),
			};

			if (plant) {
				await updatePlant(plant.id, data);
				unsavedPhoto = null;
				router.back();
			} else {
				await createPlant(data);
				unsavedPhoto = null;
				successFeedback();
				router.dismissTo({ pathname: "/garden", params: { tab: "current" } });
			}
			if (photoFailed) {
				showErrorToast(
					t("plant.form.addedWithoutPhoto", { name: displayName(data) }),
				);
				return;
			}
			Toast.show({
				type: "success",
				text1: plant
					? t("plant.form.saved")
					: t("plant.form.added", { name: displayName(data) }),
			});
		} catch {
			if (unsavedPhoto) deletePhoto(unsavedPhoto);
			showErrorToast(t("common.saveFailed"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<>
			<KeyboardFormLayout
				title={title}
				scrollRef={scrollRef}
				// With the action bar padding, ends 32px above the button like the gap between sections
				contentContainerClassName="gap-6 px-4 pb-5.5"
				actions={
					<>
						<Button
							title={plant ? t("common.save") : t("plant.form.add")}
							icon={plant ? undefined : "add-outline"}
							loading={saving}
							onPress={submit}
						/>
						{plant && (
							<Button
								variant="ghostDanger"
								title={t("plant.form.delete")}
								onPress={() => deleteSheetRef.current?.present()}
							/>
						)}
					</>
				}
			>
				<View ref={contentRef} className="gap-8">
					<View className="gap-4">
						<Text
							accessibilityRole="header"
							className="font-recoleta text-card-title text-foreground"
						>
							{t("plant.form.photo")}
						</Text>
						<PhotoPicker
							uri={form.photoUri}
							onChange={(uri) => {
								update("photoUri", uri);
								// The credit belongs to the encyclopedia photo, not to the user's own
								update("photoCredit", null);
							}}
						/>
					</View>

					<View className="gap-4">
						<Text
							accessibilityRole="header"
							className="font-recoleta text-card-title text-foreground"
						>
							{t("plant.form.identity")}
						</Text>
						<PhotoIdentification
							key={form.photoUri}
							photoUri={form.photoUri}
							scientificName={form.scientificName}
							onApply={applyIdentification}
						/>
						<LabeledField
							label={t("plant.form.nickname")}
							fieldRef={fieldRef("nickname")}
							counter={{
								length: form.nickname.length,
								max: NICKNAME_MAX_LENGTH,
							}}
						>
							<FieldInput
								accessibilityLabel={t("plant.form.nickname")}
								placeholder={t("plant.form.nicknamePlaceholder")}
								value={form.nickname}
								onChangeText={(text) => update("nickname", text)}
								error={errors.nickname}
								maxLength={NICKNAME_MAX_LENGTH}
							/>
						</LabeledField>
						<LabeledField
							label={t("plant.form.nameRequired")}
							fieldRef={fieldRef("name")}
							counter={{ length: form.name.length, max: NAME_MAX_LENGTH }}
						>
							<FieldInput
								accessibilityLabel={t("plant.form.name")}
								placeholder={t("plant.form.namePlaceholder")}
								value={form.name}
								onChangeText={(text) => {
									update("name", text);
									setNameQuery(text);
									nameChosen.current = text.trim() !== "";
									setRenamedTo(null);
								}}
								onFocus={() => setNameFocused(true)}
								onBlur={() => setNameFocused(false)}
								loading={nameSuggestions.loading}
								error={errors.name}
								maxLength={NAME_MAX_LENGTH}
								autoCapitalize="sentences"
							/>
							<NameSuggestions
								taxa={nameSuggestions.taxa}
								onPick={pickSuggestion}
							/>
							{nameSuggestions.noResult && (
								<Text className="mt-2 text-xs text-muted">
									{t("plant.form.suggestion.noResult")}
								</Text>
							)}
							{renamedTo !== null && (
								<AppliedSuggestionNote
									needsApplied={needsAppliedFor === renamedTo}
									onApplyNeeds={() => applyEncyclopediaNeeds(renamedTo)}
								/>
							)}
						</LabeledField>
						<LabeledField
							label={t("plant.form.type")}
							fieldRef={fieldRef("type")}
						>
							<SelectField
								title={t("plant.form.type")}
								placeholder={t("plant.form.typePlaceholder")}
								options={plantTypeOptions}
								value={form.type}
								onChange={(value) => update("type", value)}
								error={errors.type}
							/>
						</LabeledField>
					</View>

					<View className="gap-2">
						<Text
							accessibilityRole="header"
							className="pb-1 font-recoleta text-card-title text-foreground"
						>
							{t("plant.form.information")}
						</Text>
						{limitedInfo && <LimitedInfoNote />}

						<AccordionSection
							title={t("plant.form.details")}
							summary={t("plant.form.detailsSummary")}
							expanded={expanded.details}
							onToggle={() => toggleSection("details")}
						>
							<LabeledField
								label={t("plant.form.scientificName")}
								fieldRef={fieldRef("scientificName")}
								counter={{
									length: form.scientificName.length,
									max: SCIENTIFIC_NAME_MAX_LENGTH,
								}}
							>
								<FieldInput
									accessibilityLabel={t("plant.form.scientificName")}
									placeholder={t("plant.form.scientificNamePlaceholder")}
									value={form.scientificName}
									onChangeText={(text) => update("scientificName", text)}
									error={errors.scientificName}
									maxLength={SCIENTIFIC_NAME_MAX_LENGTH}
									autoCapitalize="sentences"
									autoCorrect={false}
								/>
							</LabeledField>
							<LabeledField
								label={t("plant.form.origin")}
								fieldRef={fieldRef("origin")}
							>
								<SelectField
									title={t("plant.form.origin")}
									placeholder={t("plant.form.originPlaceholder")}
									options={originOptions}
									value={form.origin}
									onChange={(value) => update("origin", value)}
									error={errors.origin}
								/>
							</LabeledField>
							<LabeledField
								label={t("plant.form.acquiredAt")}
								fieldRef={fieldRef("acquiredAt")}
							>
								<DateField
									title={t("plant.form.acquiredAt")}
									placeholder={t("plant.form.datePlaceholder")}
									value={form.acquiredAt}
									onChange={(value) => update("acquiredAt", value)}
									error={errors.acquiredAt}
								/>
							</LabeledField>
							<LabeledField
								label={t("plant.form.location")}
								helper={
									form.outdoor ? t("plant.form.locationUnavailable") : undefined
								}
								helperClassName="text-warning"
								fieldRef={fieldRef("location")}
							>
								<SelectField
									title={t("plant.form.location")}
									placeholder={t("plant.form.locationPlaceholder")}
									options={locationOptions}
									value={form.outdoor ? null : form.location}
									onChange={(value) => update("location", value)}
									error={errors.location}
									disabled={form.outdoor}
								/>
							</LabeledField>
							<LabeledField
								label={t("plant.form.age")}
								fieldRef={fieldRef("ageAmount")}
							>
								<View className="flex-row items-start gap-2">
									<View className="w-22">
										<FieldInput
											accessibilityLabel={t("plant.form.age")}
											placeholder={t("plant.form.agePlaceholder")}
											value={form.ageAmount}
											onChangeText={(text) => update("ageAmount", text)}
											keyboardType="number-pad"
											maxLength={3}
											className={errors.ageAmount ? "border-danger" : undefined}
										/>
									</View>
									<View className="flex-1">
										<SegmentedControl
											className="h-12"
											options={ageUnitOptions}
											value={form.ageUnit}
											onChange={(unit) => update("ageUnit", unit)}
										/>
									</View>
								</View>
								{errors.ageAmount && (
									<Text className="mt-1 text-xs text-danger">
										{errors.ageAmount}
									</Text>
								)}
							</LabeledField>
						</AccordionSection>

						<AccordionSection
							title={t("plant.form.needs")}
							summary={t("plant.form.needsSummary")}
							expanded={expanded.needs}
							onToggle={() => toggleSection("needs")}
						>
							{needs.map((need) => (
								<LabeledField
									key={need.key}
									label={need.label}
									helper={need.helper}
								>
									<SegmentedControl
										options={LEVEL_VALUES.map((value, index) => ({
											value,
											label: need.levels[index] ?? value,
										}))}
										value={LEVEL_VALUES[form[need.key] - 1] ?? "2"}
										onChange={(value) => update(need.key, Number(value))}
									/>
								</LabeledField>
							))}
							<ToggleRow
								label={t("plant.form.outdoor")}
								helper={outdoorHelper(form.temperature)}
								value={form.outdoor}
								onChange={(value) => update("outdoor", value)}
							/>
							<ToggleRow
								label={t("plant.form.toxic")}
								value={form.toxic}
								onChange={(value) => update("toxic", value)}
							/>
						</AccordionSection>

						<AccordionSection
							title={t("plant.form.lifecycle")}
							summary={t("plant.form.lifecycleSummary")}
							expanded={expanded.lifecycle}
							onToggle={() => toggleSection("lifecycle")}
						>
							<LabeledField label={t("plant.form.flowering")}>
								<SelectField
									multiple
									title={t("plant.form.flowering")}
									placeholder={t("plant.form.floweringPlaceholder")}
									options={seasonOptions}
									value={form.floweringSeasons}
									onChange={(value) => update("floweringSeasons", value)}
								/>
							</LabeledField>
							<LabeledField
								label={t("plant.form.floweringType")}
								onInfoPress={() => showHelp(floweringTypeHelp)}
							>
								<SelectField
									title={t("plant.form.floweringType")}
									placeholder={t("plant.form.floweringTypePlaceholder")}
									options={floweringTypeOptions}
									value={form.floweringType}
									onChange={(value) => update("floweringType", value)}
								/>
							</LabeledField>
							<LabeledField
								label={t("plant.form.lifespan")}
								onInfoPress={() => showHelp(lifespanHelp)}
							>
								<SelectField
									title={t("plant.form.lifespan")}
									placeholder={t("plant.form.lifespanPlaceholder")}
									options={lifespanOptions}
									value={form.lifespan}
									onChange={(value) => update("lifespan", value)}
								/>
							</LabeledField>
						</AccordionSection>

						<AccordionSection
							title={t("plant.form.notes")}
							summary={t("plant.form.notesSummary")}
							expanded={expanded.notes}
							onToggle={() => toggleSection("notes")}
						>
							<View ref={fieldRef("notes")}>
								<FieldInput
									accessibilityLabel={t("plant.form.notes")}
									placeholder={t("plant.form.notesPlaceholder")}
									value={form.notes}
									onChangeText={(text) => update("notes", text)}
									error={errors.notes}
									maxLength={NOTES_MAX_LENGTH}
									multiline
									textAlignVertical="top"
									className="h-40 py-3"
								/>
								<CharacterCount
									length={form.notes.length}
									max={NOTES_MAX_LENGTH}
									className="mt-1 text-right"
								/>
							</View>
						</AccordionSection>
					</View>
				</View>
			</KeyboardFormLayout>

			<HelpSheet ref={helpSheetRef} help={help} />
			{plant && (
				<DeletePlantSheet
					ref={deleteSheetRef}
					plant={plant}
					onCancel={() => deleteSheetRef.current?.dismiss()}
				/>
			)}
		</>
	);
}
