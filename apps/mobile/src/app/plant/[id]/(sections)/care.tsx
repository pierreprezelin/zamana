import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Button from "@/components/Button";
import StatusCard from "@/components/StatusCard";
import Text from "@/components/Text";
import { careName, dueLabel } from "@/features/care/careLabels";
import {
	careProgress,
	careStatus,
	wasDueWhenDone,
} from "@/features/care/careSchedule";
import type { CareType } from "@/features/care/careTypes";
import { CareFormSheet } from "@/features/care/components/CareFormSheet";
import {
	DueCareCard,
	HandledCareCard,
} from "@/features/care/components/DueCareCard";
import { ManageCaresSheet } from "@/features/care/components/ManageCaresSheet";
import { UpcomingCareRow } from "@/features/care/components/UpcomingCareRow";
import { plantCareSections } from "@/features/care/plantCareSections";
import { useCarePreferencesStore } from "@/features/care/useCarePreferencesStore";
import { useCareStore, usePlantCares } from "@/features/care/useCareStore";
import { usePlantSheetScroll } from "@/features/plants/components/PlantSheetScroll";
import { displayName } from "@/features/plants/plantLabels";
import { usePlant } from "@/features/plants/usePlantStore";
import { lowerFirst, t } from "@/utils/i18n";
import { useToday } from "@/utils/useToday";

export default function PlantCareScreen() {
	const { id, manage } = useLocalSearchParams<{
		id: string;
		manage?: "true";
	}>();
	const plant = usePlant(id);
	const cares = usePlantCares(id);
	const climate = useCarePreferencesStore((state) => state.climate);
	const logs = useCareStore((state) => state.logs);
	const { bottom } = useSafeAreaInsets();
	const { onScroll, paddingTop } = usePlantSheetScroll({
		scrollable: cares.length > 0 && !plant?.archivedAt,
	});
	const manageSheetRef = useRef<BottomSheetModal>(null);
	const formSheetRef = useRef<BottomSheetModal>(null);
	const [editedType, setEditedType] = useState<CareType | null>(null);
	const today = useToday();

	// Set by the header shortcut: the sheet lives here, the header in the layout
	useEffect(() => {
		const sheet = manageSheetRef.current;
		// The sheet only mounts once the plant is loaded: keep the param until then
		if (manage !== "true" || !plant || !sheet) return;
		sheet.present();
		router.setParams({ manage: undefined });
	}, [manage, plant]);

	if (!plant) return null;

	// A past plant leaves Today and the reminders: its schedule would only keep running late
	if (plant.archivedAt) {
		return (
			<View className="px-4" style={{ paddingTop }}>
				<StatusCard
					icon="pause-outline"
					title={t("care.paused.title")}
					description={t("care.paused.description", {
						name: displayName(plant),
					})}
				/>
			</View>
		);
	}

	const context = { wateringLevel: plant.watering, climate };
	const { due, handledToday, upcoming, next } = plantCareSections({
		cares,
		logs,
		context,
		today,
	});

	const manageSheet = (
		<>
			<ManageCaresSheet
				ref={manageSheetRef}
				plant={plant}
				cares={cares}
				onEdit={(type) => {
					setEditedType(type);
					formSheetRef.current?.present();
				}}
			/>
			<CareFormSheet
				ref={formSheetRef}
				plant={plant}
				type={editedType}
				care={cares.find((care) => care.type === editedType)}
			/>
		</>
	);

	// Both layouts share the sheets: one unmounted while closing would stop the next ones from opening
	return (
		<>
			{cares.length ? (
				<Animated.ScrollView
					onScroll={onScroll}
					scrollEventThrottle={16}
					contentContainerClassName="gap-6 px-4"
					contentContainerStyle={{ paddingTop, paddingBottom: bottom + 16 }}
				>
					<View className="gap-3">
						<Text
							accessibilityRole="header"
							className="font-recoleta text-card-title text-foreground"
						>
							{t("care.todo")}
						</Text>
						{due.length ? (
							due.map(({ care, dueDate }) => (
								<DueCareCard
									key={care.id}
									care={care}
									plant={plant}
									status={careStatus(dueDate, today)}
								/>
							))
						) : (
							<StatusCard
								icon="checkmark-outline"
								title={t(
									handledToday.some(
										({ care, handledLog }) =>
											handledLog.outcome === "done" &&
											wasDueWhenDone(care, handledLog, context, today),
									)
										? "care.tasks.allDone"
										: "care.upToDate.title",
								)}
								description={[
									t("care.upToDate.description", { name: displayName(plant) }),
									next?.dueDate &&
										t("care.upToDate.next", {
											care: careName(next.care.type).toLocaleLowerCase(),
											due: lowerFirst(dueLabel(next.dueDate, today)),
										}),
								]
									.filter(Boolean)
									.join("\n")}
							/>
						)}
						{handledToday.map(({ care, handledLog, dueDate }) => (
							<HandledCareCard
								key={care.id}
								care={care}
								handledLog={handledLog}
								dueDate={dueDate}
								today={today}
							/>
						))}
					</View>

					{upcoming.length > 0 && (
						<View className="gap-3">
							<Text
								accessibilityRole="header"
								className="font-recoleta text-card-title text-foreground"
							>
								{t("care.upcoming")}
							</Text>
							<View className="gap-2">
								{upcoming.map(({ care, dueDate }) => (
									<UpcomingCareRow
										key={care.id}
										care={care}
										plant={plant}
										dueDate={dueDate}
										progress={careProgress(care, today, context)}
										today={today}
									/>
								))}
							</View>
						</View>
					)}
				</Animated.ScrollView>
			) : (
				<View className="px-4" style={{ paddingTop }}>
					<StatusCard
						icon="clipboard-outline"
						title={t("care.noCare.title", { name: displayName(plant) })}
						description={t("care.noCare.description")}
					>
						<Button
							title={t("care.noCare.configure")}
							size="small"
							className="mt-2 px-4"
							onPress={() => manageSheetRef.current?.present()}
						/>
					</StatusCard>
				</View>
			)}
			{manageSheet}
		</>
	);
}
