import { useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AccordionSection from "@/components/AccordionSection";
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
	const [expanded, setExpanded] = useState<Record<string, boolean>>({});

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

	// "ready" means at least one release: this only narrows the type
	const [latest, ...olderReleases] = releases;
	if (!latest) return null;

	return (
		<LargeTitleScrollView
			title={t("screens.changelog")}
			contentContainerClassName="gap-10 p-4"
			contentContainerStyle={{ paddingBottom: bottom + 24 }}
		>
			<View className="gap-4">
				<View className="gap-1">
					<Text
						accessibilityRole="header"
						accessibilityLabel={t("changelog.version", {
							version: latest.version,
						})}
						className="font-recoleta text-page-title text-foreground"
					>
						v{latest.version}
					</Text>
					<Text className="text-muted">{formatDate(latest.date)}</Text>
				</View>
				<ArticleBody markdown={latest.body} />
			</View>
			{olderReleases.length > 0 && (
				<View className="gap-3">
					{olderReleases.map(({ version, date, body }) => (
						<AccordionSection
							key={version}
							title={`v${version}`}
							summary={formatDate(date)}
							accessibilityLabel={`${t("changelog.version", { version })}, ${formatDate(date)}`}
							expanded={Boolean(expanded[version])}
							onToggle={() =>
								setExpanded((current) => ({
									...current,
									[version]: !current[version],
								}))
							}
						>
							<ArticleBody markdown={body} />
						</AccordionSection>
					))}
				</View>
			)}
		</LargeTitleScrollView>
	);
}
