import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { Link } from "expo-router";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { ScrollView, SectionList, View } from "react-native";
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
import { twMerge } from "@/utils/twMerge";
import { useEdgeToEdge } from "@/utils/useEdgeToEdge";
import { useToday } from "@/utils/useToday";

type CareSection = {
	key: string;
	title: string;
	data: CareOverviewEntry[];
	action?: ReactNode;
	whenEmpty?: ReactNode;
};

type SectionHeaderProps = { section: CareSection; isFirst: boolean };

function SectionHeader({ section, isFirst }: SectionHeaderProps) {
	return (
		<View
			className={twMerge(
				"flex-row items-center justify-between gap-3 pb-3",
				!isFirst && "pt-6",
			)}
		>
			<Text
				accessibilityRole="header"
				className="shrink font-recoleta text-card-title text-foreground"
			>
				{section.title}
			</Text>
			{section.action}
		</View>
	);
}

// Each row draws its slice of the section card, so the list virtualizes the rows
const rowCardClassName = (index: number, count: number) =>
	twMerge(
		"border-x border-line bg-surface px-2 pb-2",
		index === 0 && "rounded-t-2xl border-t pt-2",
		index === count - 1 && "rounded-b-2xl border-b",
	);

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
	const listSections: CareSection[] = sections
		? [
				{
					key: "due",
					title: t("care.todo"),
					data: sections.due,
					action: <DoneAllButton type={type} entries={sections.due} />,
					whenEmpty: (
						<UpToDateCard
							type={type}
							sections={sections}
							today={today}
							climate={climate}
						/>
					),
				},
				{
					key: "handledToday",
					title: t("careOverview.handledToday"),
					data: sections.handledToday,
				},
				{ key: "upcoming", title: t("care.upcoming"), data: sections.upcoming },
			].filter((section) => section.data.length || section.whenEmpty)
		: [];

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
					<SectionList
						// Scrolls under the tab bar down to the screen edge, its scroll bar along the screen side
						className={TAB_SCREEN_LIST_CLASS_NAME}
						style={bleedStyle}
						{...scrollIndicatorProps}
						sections={listSections}
						keyExtractor={(entry) => entry.care.id}
						stickySectionHeadersEnabled={false}
						contentContainerClassName="pt-4"
						contentContainerStyle={[
							gutterStyle,
							{ paddingBottom: tabBarOffset + 16 },
						]}
						ListHeaderComponent={
							remindersOff ? (
								<View className="pb-6">
									<RemindersOffBanner />
								</View>
							) : undefined
						}
						renderSectionHeader={({ section }) => (
							<SectionHeader
								section={section}
								isFirst={section.key === listSections[0]?.key}
							/>
						)}
						renderItem={({ item, index, section }) => (
							<View className={rowCardClassName(index, section.data.length)}>
								<CarePlantRow
									{...item}
									today={today}
									remindersOff={remindersOff}
								/>
							</View>
						)}
						renderSectionFooter={({ section }) =>
							section.data.length ? null : section.whenEmpty
						}
					/>
				</View>
			)}
		</TabScreen>
	);
}
