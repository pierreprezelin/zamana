import { nativeApplicationVersion, nativeBuildVersion } from "expo-application";
import { Link, router } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LargeTitleScrollView } from "@/components/LargeTitle";
import SettingsRow from "@/components/SettingsRow";
import Text from "@/components/Text";
import { usePlantNetStore } from "@/features/identification/usePlantNetStore";
import { LanguageSetting } from "@/features/language/components/LanguageSetting";
import { useOnboardingStore } from "@/features/onboarding/useOnboardingStore";
import { ThemeSelector } from "@/features/theme/components/ThemeSelector";
import { UserNameSetting } from "@/features/user/components/UserNameSetting";
import { t } from "@/utils/i18n";

export default function SettingsScreen() {
	const insets = useSafeAreaInsets();
	const plantNetEnabled = usePlantNetStore((state) => state.apiKey !== null);

	return (
		<LargeTitleScrollView
			title={t("screens.settings")}
			contentContainerClassName="grow gap-6 p-4"
			contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
		>
			<ThemeSelector />
			<View>
				<UserNameSetting />
				<Link href="/settings/notifications" asChild>
					<SettingsRow
						icon="notifications-outline"
						title={t("screens.notifications")}
						value={t("settings.summaries.notifications")}
					/>
				</Link>
				<Link href="/settings/location" asChild>
					<SettingsRow
						icon="earth-outline"
						title={t("screens.location")}
						value={t("settings.summaries.location")}
					/>
				</Link>
				<Link href="/settings/home" asChild>
					<SettingsRow
						icon="home-outline"
						title={t("screens.home")}
						value={t("settings.summaries.home")}
					/>
				</Link>
				<Link href="/settings/plantnet" asChild>
					<SettingsRow
						icon="scan-outline"
						title={t("screens.plantnet")}
						value={t(
							plantNetEnabled
								? "settings.summaries.plantnetOn"
								: "settings.summaries.plantnetOff",
						)}
					/>
				</Link>
				<Link href="/settings/ergonomics" asChild>
					<SettingsRow
						icon="hand-left-outline"
						title={t("screens.ergonomics")}
						value={t("settings.summaries.ergonomics")}
					/>
				</Link>
				<LanguageSetting />
				<Link href="/settings/backup" asChild>
					<SettingsRow
						icon="save-outline"
						title={t("screens.backup")}
						value={t("settings.summaries.backup")}
					/>
				</Link>
				<Link href="/settings/about" asChild>
					<SettingsRow
						icon="information-circle-outline"
						title={t("screens.about")}
						value={t("settings.summaries.about")}
					/>
				</Link>
				<SettingsRow
					icon="refresh-outline"
					title={t("settings.restartOnboarding")}
					navigates={false}
					onPress={() => {
						useOnboardingStore.setState({ completed: false });
						router.replace("/welcome");
					}}
				/>
			</View>
			<Text className="mt-auto text-center text-xs text-muted">
				Zamana v{nativeApplicationVersion} (build {nativeBuildVersion})
			</Text>
		</LargeTitleScrollView>
	);
}
