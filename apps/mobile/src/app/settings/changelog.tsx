import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LargeTitleScrollView } from "@/components/LargeTitle";
import Text from "@/components/Text";
import { ArticleBody } from "@/features/articles/components/ArticleBody";
import { ArticlesUnavailable } from "@/features/articles/components/ArticlesUnavailable";
import { useChangelog } from "@/features/changelog/useChangelog";
import { formatDate } from "@/utils/dates";
import { t } from "@/utils/i18n";

export default function ChangelogScreen() {
	const { bottom } = useSafeAreaInsets();
	const { releases, availability, retry } = useChangelog();

	if (availability !== "ready") {
		return (
			<ArticlesUnavailable
				availability={availability}
				onRetry={retry}
				loadFailedMessage={t("changelog.loadFailed")}
				emptyMessage={t("changelog.empty")}
			/>
		);
	}

	return (
		<LargeTitleScrollView
			title={t("screens.changelog")}
			contentContainerClassName="gap-10 p-4"
			contentContainerStyle={{ paddingBottom: bottom + 24 }}
		>
			{releases.map(({ version, date, body }) => (
				<View key={version} className="gap-4">
					<View className="gap-1">
						<Text
							accessibilityRole="header"
							className="font-recoleta text-page-title text-foreground"
						>
							v{version}
						</Text>
						<Text className="text-muted">{formatDate(date)}</Text>
					</View>
					<ArticleBody markdown={body} />
				</View>
			))}
		</LargeTitleScrollView>
	);
}
