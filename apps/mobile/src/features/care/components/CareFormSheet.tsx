import {
	type BottomSheetModal,
	useBottomSheetModal,
} from "@gorhom/bottom-sheet";
import { type Ref, useRef, useState } from "react";
import { View } from "react-native";
import BottomSheet from "@/components/BottomSheet";
import Button from "@/components/Button";
import DateField from "@/components/DateField";
import FieldInput from "@/components/FieldInput";
import FieldLabel from "@/components/FieldLabel";
import SegmentedControl from "@/components/SegmentedControl";
import SelectField from "@/components/SelectField";
import Text from "@/components/Text";
import ToggleRow from "@/components/ToggleRow";
import { careName } from "@/features/care/careLabels";
import { wateringIntervalDays } from "@/features/care/careSchedule";
import { careInputSchema } from "@/features/care/careSchema";
import {
	type Care,
	type CareType,
	FREQUENCY_UNITS,
	type FrequencyUnit,
} from "@/features/care/careTypes";
import { CareBadge } from "@/features/care/components/CareBadge";
import { StopCareSheet } from "@/features/care/components/StopCareSheet";
import { useCarePreferencesStore } from "@/features/care/useCarePreferencesStore";
import { useCareStore } from "@/features/care/useCareStore";
import { RemindersOffBanner } from "@/features/notifications/components/RemindersOffBanner";
import { useRemindersOff } from "@/features/notifications/useRemindersOff";
import { needs } from "@/features/plants/plantOptions";
import type { Plant } from "@/features/plants/plantSchema";
import { usePlantStore } from "@/features/plants/usePlantStore";
import { toISODate } from "@/utils/dates";
import { errorFeedback } from "@/utils/haptics";
import { locale, pluralForm, t } from "@/utils/i18n";
import { showErrorToast } from "@/utils/toast";

const LEVELS = ["1", "2", "3"] as const;
// Suggested when switching to "some months": the usual growing season
const DEFAULT_PERIOD = { startMonth: "3", endMonth: "10" };

const wateringLevels =
	needs.find((need) => need.key === "watering")?.levels ?? [];
const levelOptions = LEVELS.map((value, index) => ({
	value,
	label: wateringLevels[index] ?? value,
}));
const unitOptions = FREQUENCY_UNITS.map((value) => ({
	value,
	label: t(`care.form.units.${value}`),
}));
const monthOptions = Array.from({ length: 12 }, (_, index) => {
	const month = new Date(2000, index, 1).toLocaleDateString(locale(), {
		month: "long",
	});
	return {
		value: String(index + 1),
		label: month.charAt(0).toLocaleUpperCase(locale()) + month.slice(1),
	};
});

type CareFormProps = {
	plant: Plant;
	type: CareType;
	care?: Care;
};

function CareForm({ plant, type, care }: CareFormProps) {
	const climate = useCarePreferencesStore((state) => state.climate);
	const { createCare, updateCare } = useCareStore.getState();
	const updatePlant = usePlantStore((state) => state.updatePlant);
	const { dismissAll } = useBottomSheetModal();
	const stopSheetRef = useRef<BottomSheetModal>(null);
	const isWatering = type === "watering";

	const [level, setLevel] = useState(
		String(plant.watering) as (typeof LEVELS)[number],
	);
	const [amount, setAmount] = useState(
		// Most cares come back every week, month or year
		care?.frequency ? String(care.frequency.amount) : "1",
	);
	const [unit, setUnit] = useState<FrequencyUnit>(
		care?.frequency?.unit ?? "week",
	);
	const [someMonths, setSomeMonths] = useState(Boolean(care?.period));
	const [startMonth, setStartMonth] = useState(
		care?.period ? String(care.period.startMonth) : DEFAULT_PERIOD.startMonth,
	);
	const [endMonth, setEndMonth] = useState(
		care?.period ? String(care.period.endMonth) : DEFAULT_PERIOD.endMonth,
	);
	const [lastDoneAt, setLastDoneAt] = useState(care?.lastDoneAt ?? null);
	const [reminder, setReminder] = useState(care?.reminder ?? true);
	const remindersOff = useRemindersOff().reason !== null;
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [saving, setSaving] = useState(false);

	const save = async () => {
		const result = careInputSchema.safeParse({
			type,
			frequency:
				!isWatering && amount ? { amount: Number(amount), unit } : null,
			period:
				!isWatering && someMonths
					? { startMonth: Number(startMonth), endMonth: Number(endMonth) }
					: null,
			lastDoneAt,
			reminder,
		});
		if (!result.success) {
			errorFeedback();
			setErrors(
				Object.fromEntries(
					result.error.issues.map((issue) => [
						String(issue.path[0]),
						issue.message,
					]),
				),
			);
			return;
		}
		setSaving(true);
		try {
			if (isWatering && Number(level) !== plant.watering) {
				await updatePlant(plant.id, { ...plant, watering: Number(level) });
			}
			if (care) await updateCare(care.id, result.data);
			else await createCare(plant.id, result.data);
			dismissAll();
		} catch {
			showErrorToast(t("common.saveFailed"));
		} finally {
			setSaving(false);
		}
	};

	const intervalDays = wateringIntervalDays(
		Number(level),
		toISODate(new Date()),
		climate,
	);

	return (
		<>
			<View>
				<FieldLabel>{t("care.form.type")}</FieldLabel>
				<View className="flex-row items-center gap-3">
					<CareBadge type={type} size={36} />
					<Text className="font-outfit-semibold text-base text-foreground">
						{careName(type)}
					</Text>
				</View>
			</View>

			{isWatering ? (
				<View>
					<FieldLabel>{t("care.form.waterNeed")}</FieldLabel>
					<SegmentedControl
						options={levelOptions}
						value={level}
						onChange={setLevel}
					/>
					<Text className="mt-2 text-xs text-muted">
						{t(`care.form.currentInterval.${pluralForm(intervalDays)}`, {
							amount: intervalDays,
						})}
					</Text>
				</View>
			) : (
				<>
					<View>
						<FieldLabel>{t("care.form.frequency")}</FieldLabel>
						<View className="flex-row items-center gap-2">
							<FieldInput
								inBottomSheet
								className="w-16 text-center"
								keyboardType="number-pad"
								maxLength={2}
								accessibilityLabel={t("care.form.frequencyAmount")}
								placeholder={t("care.form.frequencyPlaceholder")}
								value={amount}
								onChangeText={setAmount}
							/>
							<SegmentedControl
								className="h-12 flex-1"
								options={unitOptions}
								value={unit}
								onChange={setUnit}
							/>
						</View>
						<Text
							className={`mt-2 text-xs ${errors.frequency ? "text-danger" : "text-muted"}`}
						>
							{errors.frequency ?? t("care.form.frequencyHelper")}
						</Text>
					</View>
					<View className="gap-2">
						<FieldLabel className="mb-0">{t("care.form.period")}</FieldLabel>
						<SegmentedControl
							options={[
								{ value: "all", label: t("care.form.allYear") },
								{ value: "some", label: t("care.form.someMonths") },
							]}
							value={someMonths ? "some" : "all"}
							onChange={(value) => setSomeMonths(value === "some")}
						/>
						{someMonths && (
							<View className="flex-row gap-2">
								<View className="flex-1">
									<SelectField
										title={t("care.form.from")}
										placeholder={t("care.form.from")}
										valuePrefix={t("care.form.from")}
										clearable={false}
										options={monthOptions}
										value={startMonth}
										onChange={(month) => month && setStartMonth(month)}
									/>
								</View>
								<View className="flex-1">
									<SelectField
										title={t("care.form.to")}
										placeholder={t("care.form.to")}
										valuePrefix={t("care.form.to")}
										clearable={false}
										options={monthOptions}
										value={endMonth}
										onChange={(month) => month && setEndMonth(month)}
									/>
								</View>
							</View>
						)}
					</View>
				</>
			)}

			<View>
				<FieldLabel>{t("care.form.lastDone")}</FieldLabel>
				<DateField
					title={t("care.form.lastDone")}
					placeholder={t("care.form.lastDonePlaceholder")}
					value={lastDoneAt}
					onChange={setLastDoneAt}
					error={errors.lastDoneAt}
				/>
				<Text className="mt-2 text-xs text-muted">
					{t("care.form.lastDoneHelper")}
				</Text>
			</View>

			<View className="gap-3">
				<ToggleRow
					label={t("care.form.reminders")}
					helper={t(
						isWatering
							? "care.form.wateringRemindersHelper"
							: "care.form.remindersHelper",
					)}
					value={reminder}
					onChange={setReminder}
					disabled={remindersOff}
				/>
				<RemindersOffBanner />
			</View>

			<View className="gap-2">
				<Button title={t("common.save")} loading={saving} onPress={save} />
				{care && (
					<Button
						variant="ghostDanger"
						title={t("care.form.stop")}
						onPress={() => stopSheetRef.current?.present()}
					/>
				)}
			</View>

			{care && <StopCareSheet ref={stopSheetRef} care={care} />}
		</>
	);
}

type CareFormSheetProps = {
	ref: Ref<BottomSheetModal>;
	plant: Plant;
	type: CareType | null;
	care?: Care;
};

// Stays mounted, so it opens right away: only its form changes with the care
export function CareFormSheet({ ref, plant, type, care }: CareFormSheetProps) {
	return (
		<BottomSheet
			ref={ref}
			title={t(care ? "care.form.editTitle" : "care.form.configureTitle")}
			endsWithButtons
		>
			{type && (
				// Starts afresh for another care, or once this one is created
				<CareForm
					key={`${type}-${care?.id}`}
					plant={plant}
					type={type}
					care={care}
				/>
			)}
		</BottomSheet>
	);
}
