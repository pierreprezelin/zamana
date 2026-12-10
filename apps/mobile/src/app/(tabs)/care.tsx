import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { Link } from "expo-router";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import Button from "@/components/Button";
import Chip from "@/components/Chip";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import Pressable from "@/components/Pressable";
import StatusCard from "@/components/StatusCard";
import { TAB_SCREEN_LIST_CLASS_NAME, TabScreen } from "@/components/TabScreen";
import Text from "@/components/Text";
import { careAppearance } from "@/features/care/careAppearance";
import {
	careName,
	careVerb,
	dueLabel,
	plantTasksSummary,
} from "@/features/care/careLabels";
import {
	type CareOverviewEntry,
	type CareOverviewSections,
	careOverview,
} from "@/features/care/careOverview";
import { wasDueWhenDone } from "@/features/care/careSchedule";
import type { CareType, Climate } from "@/features/care/careTypes";
import { CarePlantRow } from "@/features/care/components/CarePlantRow";
import { useCareActions } from "@/features/care/useCareActions";
import { useCarePreferencesStore } from "@/features/care/useCarePreferencesStore";
import { useCareStore } from "@/features/care/useCareStore";
import { RemindersOffBanner } from "@/features/notifications/components/RemindersOffBanner";
import { useRemindersOff } from "@/features/notifications/useRemindersOff";
import { EmptyGarden } from "@/features/plants/components/EmptyGarden";
import { displayName } from "@/features/plants/plantLabels";
import { usePlantStore } from "@/features/plants/usePlantStore";
import { lowerFirst, t } from "@/utils/i18n";
import { useTabBarOffset } from "@/utils/tabBarOffset";
import { useEdgeToEdge } from "@/utils/useEdgeToEdge";
import { useToday } from "@/utils/useToday";

type SectionProps = {
	title: string;
	entries: CareOverviewEntry[];
	today: string;
	remindersOff: boolean;
	action?: ReactNode;
	whenEmpty?: ReactNode;
};

function Section({
	title,
	entries,
	today,
	remindersOff,
	action,
	whenEmpty,
}: SectionProps) {
	if (!entries.length && !whenEmpty) return null;
	return (
		<View className="gap-3">
			<View className="flex-row items-center justify-between gap-3">
				<Text
					accessibilityRole="header"
					className="shrink font-recoleta text-card-title text-foreground"
				>
					{title}
				</Text>
				{action}
			</View>
			{entries.length ? (
				<View className="gap-2 rounded-2xl border border-line bg-surface p-2">
					{entries.map((entry) => (
						<CarePlantRow
							key={entry.care.id}
							entry={entry}
							today={today}
							remindersOff={remindersOff}
						/>
					))}
				</View>
			) : (
				whenEmpty
			)}
		</View>
	);
}

type DoneAllButtonProps = { type: CareType; entries: CareOverviewEntry[] };

// Kept mounted by the due section, which shows its whenEmpty card once the list empties while the cares are done
function DoneAllButton({ type, entries }: DoneAllButtonProps) {
	const sheetRef = useRef<BottomSheetModal>(null);
	const { doneAll } = useCareActions();
	const [confirming, setConfirming] = useState<CareOverviewEntry[]>([]);
	const verb = careVerb(type);

	return (
		<>
			{entries.length >= 2 && (
				<Pressable
					accessibilityRole="button"
					accessibilityLabel={t("careOverview.doneAll.label", {
						verb,
						amount: entries.length,
					})}
					pressedOpacity={0.6}
					hitSlop={12}
					onPress={() => {
						setConfirming(entries);
						sheetRef.current?.present();
					}}
				>
					<Text className="font-outfit-semibold text-muted">
						{t("careOverview.doneAll.button")}
					</Text>
				</Pressable>
			)}
			<ConfirmSheet
				ref={sheetRef}
				title={t("careOverview.doneAll.title", {
					verb,
					amount: confirming.length,
				})}
				description={t("careOverview.doneAll.description")}
				confirmLabel={verb}
				confirmColors={{
					className: careAppearance[type].background,
					textClassName: "text-surface",
					indicatorClassName: "accent-surface",
				}}
				onConfirm={async () => {
					await doneAll(confirming.map(({ care }) => care));
					sheetRef.current?.dismiss();
				}}
			/>
		</>
	);
}

type UpToDateCardProps = {
	type: CareType;
	sections: CareOverviewSections;
	today: string;
	climate: Climate;
};

function UpToDateCard({ type, sections, today, climate }: UpToDateCardProps) {
	const allDone = sections.handledToday.some(
		({ plant, care, handledLog }) =>
			handledLog?.outcome === "done" &&
			wasDueWhenDone(
				care,
				handledLog,
				{ wateringLevel: plant.watering, climate },
				today,
			),
	);
	const next = sections.upcoming.find(({ dueDate }) => dueDate);
	return (
		<StatusCard
			icon="checkmark-outline"
			title={t(
				allDone
					? "careOverview.upToDate.allDone"
					: "careOverview.upToDate.title",
				{ care: careName(type) },
			)}
			description={
				next?.dueDate
					? t("careOverview.next", {
							name: displayName(next.plant),
							due: lowerFirst(dueLabel(next.dueDate, today)),
						})
					: undefined
			}
		/>
	);
}

export default function CareScreen() {
	const plants = usePlantStore((state) => state.plants);
	const cares = useCareStore((state) => state.cares);
	const logs = useCareStore((state) => state.logs);
	const climate = useCarePreferencesStore((state) => state.climate);
	const remindersOff = useRemindersOff().reason !== null;
	const tabBarOffset = useTabBarOffset();
	const { gutterStyle, bleedStyle, scrollIndicatorProps } = useEdgeToEdge();
	const [selectedType, setSelectedType] = useState<CareType>();
	const today = useToday();

	const { types, sectionsByType, counts } = useMemo(
		() => careOverview({ plants, cares, logs, today, climate }),
		[plants, cares, logs, today, climate],
	);
	const hasPlants = plants.some((plant) => !plant.archivedAt);
	// The selected type falls back to the first one once its last care is stopped
	const type =
		selectedType && types.includes(selectedType) ? selectedType : types[0];
	const sections = type && sectionsByType.get(type);
	const subtitle = !hasPlants
		? t("garden.noPlant")
		: sections
			? plantTasksSummary(
					counts.due,
					counts.done,
					counts.skipped,
					counts.upcoming,
				)
			: t("careOverview.noCare.title");

	return (
		<TabScreen title={t("careOverview.title")} subtitle={subtitle} showSettings>
			{!hasPlants ? (
				<View
					className="flex-1 justify-center"
					style={{ paddingBottom: tabBarOffset }}
				>
					<EmptyGarden />
				</View>
			) : !sections ? (
				<StatusCard
					icon="clipboard-outline"
					title={t("careOverview.noCare.title")}
					description={t("careOverview.noCare.description")}
				>
					<Link href="/garden" asChild>
						<Button
							title={t("careOverview.noCare.seeGarden")}
							size="small"
							className="mt-2 px-4"
						/>
					</Link>
				</StatusCard>
			) : (
				<View className="flex-1 gap-2">
					<ScrollView
						horizontal
						showsHorizontalScrollIndicator={false}
						accessibilityRole="tablist"
						// Scrolls to the screen edges, the chips aligned with the content
						className="shrink-0 grow-0"
						style={bleedStyle}
						contentContainerClassName="gap-2"
						contentContainerStyle={gutterStyle}
					>
						{types.map((chipType) => (
							<Chip
								key={chipType}
								label={careName(chipType)}
								selected={chipType === type}
								onPress={() => setSelectedType(chipType)}
							/>
						))}
					</ScrollView>
					<ScrollView
						// Scrolls under the tab bar down to the screen edge, its scroll bar along the screen side
						className={TAB_SCREEN_LIST_CLASS_NAME}
						style={bleedStyle}
						{...scrollIndicatorProps}
						contentContainerClassName="gap-6 pt-4"
						contentContainerStyle={[
							gutterStyle,
							{ paddingBottom: tabBarOffset + 16 },
						]}
					>
						<RemindersOffBanner />
						<Section
							title={t("care.todo")}
							entries={sections.due}
							today={today}
							remindersOff={remindersOff}
							action={<DoneAllButton type={type} entries={sections.due} />}
							whenEmpty={
								<UpToDateCard
									type={type}
									sections={sections}
									today={today}
									climate={climate}
								/>
							}
						/>
						<Section
							title={t("careOverview.handledToday")}
							entries={sections.handledToday}
							today={today}
							remindersOff={remindersOff}
						/>
						<Section
							title={t("care.upcoming")}
							entries={sections.upcoming}
							today={today}
							remindersOff={remindersOff}
						/>
					</ScrollView>
				</View>
			)}
		</TabScreen>
	);
}
