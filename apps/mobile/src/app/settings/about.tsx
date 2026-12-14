import { Link } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LargeTitleScrollView } from "@/components/LargeTitle";
import SettingsRow from "@/components/SettingsRow";
import Text from "@/components/Text";
import { STORE_URL } from "@/features/appVersion/storeUrl";
import { locale, t } from "@/utils/i18n";

const REPOSITORY_URL = "https://github.com/pierreprezelin/zamana";
const SITE_URL = "https://zamana.garden";

export default function AboutScreen() {
	const { bottom } = useSafeAreaInsets();
	const privacyUrl = `${SITE_URL}${locale() === "fr" ? "/confidentialite/" : "/en/privacy/"}`;
	const legalNoticeUrl = `${SITE_URL}${locale() === "fr" ? "/mentions-legales/" : "/en/legal-notice/"}`;

	return (
		<LargeTitleScrollView
			title={t("screens.about")}
			contentContainerClassName="gap-6 p-4"
			contentContainerStyle={{ paddingBottom: bottom + 16 }}
		>
			<View className="gap-3">
				<Text
					accessibilityRole="header"
					className="font-recoleta text-card-title text-foreground"
				>
					{t("about.story.title")}
				</Text>
				<Text className="text-muted">{t("about.story.tree")}</Text>
				<Text className="text-muted">{t("about.story.tribute")}</Text>
			</View>
			<View className="gap-3">
				<Text
					accessibilityRole="header"
					className="font-recoleta text-card-title text-foreground"
				>
					{t("about.openSource.title")}
				</Text>
				<Text className="text-muted">{t("about.openSource.license")}</Text>
				<SettingsRow
					icon="logo-github"
					title={t("about.openSource.repository")}
					url={REPOSITORY_URL}
				/>
			</View>
			<View className="gap-3">
				<Text
					accessibilityRole="header"
					className="font-recoleta text-card-title text-foreground"
				>
					{t("about.links.title")}
				</Text>
				<View>
					<Link href="/settings/changelog" asChild>
						<SettingsRow icon="rocket-outline" title={t("screens.changelog")} />
					</Link>
					<SettingsRow
						icon="star-outline"
						title={t("about.links.rate")}
						url={STORE_URL}
						navigates={false}
					/>
					<SettingsRow
						icon="globe-outline"
						title={t("about.links.site")}
						url={SITE_URL}
					/>
					<SettingsRow
						icon="shield-checkmark-outline"
						title={t("about.links.privacy")}
						url={privacyUrl}
					/>
					<SettingsRow
						icon="document-text-outline"
						title={t("about.links.legalNotice")}
						url={legalNoticeUrl}
					/>
				</View>
			</View>
		</LargeTitleScrollView>
	);
}
