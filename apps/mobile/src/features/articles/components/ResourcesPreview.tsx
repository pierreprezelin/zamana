import { Link } from "expo-router";
import { ScrollView, View } from "react-native";
import { Ionicons } from "@/components/ionicons";
import Pressable from "@/components/Pressable";
import Text from "@/components/Text";
import {
	ARTICLE_CATEGORIES,
	categoryIcons,
} from "@/features/articles/articles";
import { t } from "@/utils/i18n";
import { useEdgeToEdge } from "@/utils/useEdgeToEdge";

export function ResourcesPreview() {
	const { gutterStyle, bleedStyle } = useEdgeToEdge();
	return (
		<View className="gap-3">
			<View className="flex-row items-center justify-between">
				<Text
					accessibilityRole="header"
					className="font-recoleta text-section-title text-foreground"
				>
					{t("resources.title")}
				</Text>
				<Link href="/tips">
					<Text className="font-outfit-semibold text-muted">
						{t("resources.seeMore")}
					</Text>
				</Link>
			</View>
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				// Bleeds to the screen edges like the garden preview
				style={bleedStyle}
				contentContainerClassName="gap-2"
				contentContainerStyle={gutterStyle}
			>
				{ARTICLE_CATEGORIES.map((category) => (
					<Link key={category} href={`/tips/category/${category}`} asChild>
						<Pressable
							accessibilityRole="button"
							pressedOpacity={0.75}
							className="h-12 flex-row items-center gap-3 rounded-xl border border-line bg-surface px-4"
						>
							<Text className="text-base text-foreground">
								{t(`articles.categories.${category}`)}
							</Text>
							<Ionicons
								name={categoryIcons[category]}
								size={20}
								className="text-primary"
							/>
						</Pressable>
					</Link>
				))}
			</ScrollView>
		</View>
	);
}
