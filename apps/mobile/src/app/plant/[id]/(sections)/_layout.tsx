import { router, useLocalSearchParams, usePathname } from "expo-router";
import {
	TabList,
	TabSlot,
	Tabs,
	TabTrigger,
	type TabTriggerSlotProps,
} from "expo-router/ui";
import { useMemo, useRef, useState } from "react";
import { View } from "react-native";
import Animated, {
	useAnimatedStyle,
	useSharedValue,
} from "react-native-reanimated";
import Chip from "@/components/Chip";
import {
	FadingHeaderTitle,
	useFadingHeaderTitle,
} from "@/components/FadingHeaderTitle";
import { MessageScreen } from "@/components/MessageScreen";
import Text from "@/components/Text";
import {
	type PlantHeaderAction,
	PlantHeaderActions,
} from "@/features/plants/components/PlantHeaderActions";
import { PlantPhoto } from "@/features/plants/components/PlantPhoto";
import { PlantSheetScrollProvider } from "@/features/plants/components/PlantSheetScroll";
import { displayName } from "@/features/plants/plantLabels";
import { usePlant } from "@/features/plants/usePlantStore";
import { t } from "@/utils/i18n";
import { useHeaderOffset, useIsIphoneDuo } from "@/utils/iphoneDuo";
import { useLastDefined } from "@/utils/useLastDefined";

type Section = {
	name: string;
	path: "" | "/care" | "/history";
	label: string;
	headerAction?: PlantHeaderAction;
};

const sections: Section[] = [
	{
		name: "index",
		path: "",
		label: t("plant.info.sections.information"),
		headerAction: {
			icon: "pencil-outline",
			iconSize: 20,
			sfSymbol: "pencil",
			label: t("plant.info.edit"),
			path: "/edit",
		},
	},
	{
		name: "care",
		path: "/care",
		label: t("plant.info.sections.care"),
		headerAction: {
			icon: "options-outline",
			iconSize: 22,
			sfSymbol: "slider.horizontal.3",
			label: t("care.manageSheet.title"),
			params: { manage: "true" },
		},
	},
	{
		name: "history",
		path: "/history",
		label: t("plant.info.sections.history"),
		headerAction: {
			icon: "document-text-outline",
			iconSize: 22,
			sfSymbol: "doc.text",
			label: t("plant.info.addHistoryEntry"),
			path: "/history-entry",
		},
	},
];

// On the iPhone Duo, the plant name shows above the chips once scrolled away: one title line and the gap to the chips
const RAIL_TITLE_HEIGHT = 26 + 8;
// The iPhone Duo header is see-through: the plant header starts at the top of the screen, as far down as a tab title
const RAIL_SCREEN_TOP = 24;
const RAIL_TITLE_TOP = 16;

type TabChipProps = TabTriggerSlotProps & {
	label: string;
	selected: boolean;
};

// Drops the trigger's own row style, which would push the label to the left
function TabChip({ isFocused, style, ref, href, ...props }: TabChipProps) {
	return <Chip {...props} />;
}

export default function PlantSectionsLayout() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const plant = usePlant(id);
	const pathname = usePathname();
	// While a screen is pushed over the plant, the pathname is its own; iOS only restores it once the back transition ends
	const selectedSection = useLastDefined(
		sections.find((section) => pathname === `/plant/${id}${section.path}`),
	);
	const wasShown = useRef(false);
	if (plant) wasShown.current = true;
	const fadingTitle = useFadingHeaderTitle();
	const isIphoneDuo = useIsIphoneDuo();
	const headerOffset = useHeaderOffset();
	const { scrollY, onScroll } = fadingTitle;
	// Scrolls the photo and name away, the chips then stay under the navigation bar
	const chipsTop = useSharedValue(0);
	const [headerHeight, setHeaderHeight] = useState(0);
	const headerStyle = useAnimatedStyle(() => {
		const stickyTop = isIphoneDuo
			? chipsTop.get() - RAIL_TITLE_HEIGHT - RAIL_TITLE_TOP
			: chipsTop.get();
		return {
			transform: [
				{ translateY: -Math.min(Math.max(scrollY.get(), 0), stickyTop) },
			],
		};
	});
	// Covers the photo and the name, with the title at the bottom
	const railTitleStyle = useAnimatedStyle(() => ({
		paddingTop: chipsTop.get() - RAIL_TITLE_HEIGHT,
	}));
	const sheetScroll = useMemo(
		// With the header bottom padding, 24px between the chips and the section, as between sections
		() => ({ scrollY, onScroll, paddingTop: headerHeight + 16 }),
		[scrollY, onScroll, headerHeight],
	);

	if (!plant) {
		// Just deleted, the screen is being dismissed
		if (wasShown.current) return null;
		return (
			<View className="flex-1" style={{ paddingTop: headerOffset }}>
				<MessageScreen
					title={t("common.pageNotFound")}
					text={t("plant.notFound")}
					action={{
						title: t("plant.backToGarden"),
						icon: "leaf-outline",
						onPress: () => router.replace("/garden"),
					}}
				/>
			</View>
		);
	}

	// The care and history of a past plant are read-only
	const headerAction =
		plant.archivedAt && selectedSection?.name !== "index"
			? undefined
			: selectedSection?.headerAction;
	const openManageSheet = (params: { manage: "true" }) => {
		// Still shown over a pushed screen during the iOS back transition
		if (pathname === `/plant/${id}/care`) router.setParams(params);
	};

	return (
		// Back leaves the plant, wherever it was opened, instead of walking back through its sections
		<Tabs style={{ flex: 1 }} options={{ backBehavior: "none" }}>
			<PlantHeaderActions
				plantId={id}
				action={headerAction}
				onParams={openManageSheet}
				headerTitle={() => (
					<FadingHeaderTitle
						title={displayName(plant)}
						scrollY={scrollY}
						titleTop={fadingTitle.titleTop}
						titleBottom={fadingTitle.titleBottom}
					/>
				)}
			/>
			{/* Tabs only reads the triggers of a TabList it holds directly, so the chips below refer to them by name */}
			<TabList style={{ display: "none" }}>
				{sections.map((section) => (
					<TabTrigger
						key={section.name}
						name={section.name}
						href={`/plant/${id}${section.path}`}
					/>
				))}
			</TabList>
			<Animated.View
				ref={fadingTitle.containerRef}
				onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
				// A swipe on the photo or the name scrolls the section underneath
				pointerEvents="box-none"
				// Before the section, so screen readers read the name and the tabs first
				style={[headerStyle, { paddingTop: isIphoneDuo ? RAIL_SCREEN_TOP : 0 }]}
				className="absolute inset-x-0 top-0 z-10 gap-4 bg-background px-4 pb-2"
			>
				<View className="flex-row items-center gap-4" pointerEvents="none">
					<PlantPhoto photo={plant.photo} className="size-16 rounded-xl" />
					<View className="flex-1">
						<Text
							ref={fadingTitle.titleRef}
							onLayout={fadingTitle.onTitleLayout}
							// The nickname and name length limits keep the shrink around 22px
							numberOfLines={plant.nickname ? 1 : 2}
							adjustsFontSizeToFit
							minimumFontScale={0.78}
							accessibilityRole="header"
							className="font-recoleta text-page-title text-foreground"
						>
							{displayName(plant)}
						</Text>
						{plant.scientificName && (
							<Text className="text-base text-muted">
								{plant.scientificName}
							</Text>
						)}
					</View>
				</View>
				{isIphoneDuo && (
					// The rail has no header bar to show the name in
					<FadingHeaderTitle
						title={displayName(plant)}
						scrollY={scrollY}
						titleTop={fadingTitle.titleTop}
						titleBottom={fadingTitle.titleBottom}
						className="absolute inset-x-0 top-0 bg-background px-4"
						style={railTitleStyle}
					/>
				)}
				<View
					className="flex-row gap-2"
					pointerEvents="box-none"
					onLayout={(event) => chipsTop.set(event.nativeEvent.layout.y)}
				>
					{sections.map((section) => (
						<TabTrigger
							key={section.name}
							name={section.name}
							// Remounts the section, so it opens scrolled to the top
							resetOnFocus
							asChild
						>
							<TabChip
								label={section.label}
								selected={selectedSection?.name === section.name}
							/>
						</TabTrigger>
					))}
				</View>
			</Animated.View>
			<PlantSheetScrollProvider value={sheetScroll}>
				{/* Waits for the header height, or the section would show under it then jump */}
				{headerHeight > 0 && <TabSlot />}
			</PlantSheetScrollProvider>
		</Tabs>
	);
}
