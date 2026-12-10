import { Link } from "expo-router";
import { FlatList, View } from "react-native";
import Text from "@/components/Text";
import { EmptyGarden } from "@/features/plants/components/EmptyGarden";
import { PlantCard } from "@/features/plants/components/PlantCard";
import { useGridTileWidth } from "@/features/plants/useGridTileWidth";
import { useCurrentPlants } from "@/features/plants/usePlantStore";
import { t } from "@/utils/i18n";
import { useEdgeToEdge } from "@/utils/useEdgeToEdge";

const GARDEN_PREVIEW_LIMIT = 10;

export function GardenPreview() {
	const plants = useCurrentPlants();
	const tileWidth = useGridTileWidth();
	const { gutterStyle, bleedStyle } = useEdgeToEdge();

	return (
		<View className="gap-3">
			<View className="flex-row items-center justify-between">
				<Text
					accessibilityRole="header"
					className="font-recoleta text-section-title text-foreground"
				>
					{t("garden.title")}
				</Text>
				{plants.length > 0 && (
					<View className="flex-row items-center gap-2">
						<Link href="/plant/new">
							<Text className="font-outfit-semibold text-muted">
								{t("tabs.add")}
							</Text>
						</Link>
						<Text className="text-muted">·</Text>
						<Link href="/garden">
							<Text className="font-outfit-semibold text-muted">
								{t("garden.seeAll")}
							</Text>
						</Link>
					</View>
				)}
			</View>
			{plants.length > 0 ? (
				<FlatList
					horizontal
					data={plants.slice(0, GARDEN_PREVIEW_LIMIT)}
					keyExtractor={(plant) => plant.id}
					renderItem={({ item }) => (
						<PlantCard plant={item} style={{ width: tileWidth }} />
					)}
					showsHorizontalScrollIndicator={false}
					// Bleeds to the screen edges like the design
					style={bleedStyle}
					contentContainerClassName="gap-2"
					contentContainerStyle={gutterStyle}
				/>
			) : (
				<View className="rounded-2xl bg-primary-tint p-6">
					<EmptyGarden iconBackgroundClassName="bg-surface" />
				</View>
			)}
		</View>
	);
}
