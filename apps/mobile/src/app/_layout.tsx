import "../global.css";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import {
	clearLastNotificationResponse,
	DEFAULT_ACTION_IDENTIFIER,
	useLastNotificationResponse,
} from "expo-notifications";
import { Observe, ObserveRoot, useObserve } from "expo-observe";
import { type ErrorBoundaryProps, router, Stack } from "expo-router";
import {
	DarkTheme,
	DefaultTheme,
	getFocusedRouteNameFromRoute,
	ThemeProvider,
} from "expo-router/react-navigation";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState, Platform, useColorScheme, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { HeaderBackButton } from "@/components/HeaderBackButton";
import { MessageScreen } from "@/components/MessageScreen";
import { toastConfig } from "@/components/toastConfig";
import { ForceUpdateSheet } from "@/features/appVersion/components/ForceUpdateSheet";
import { reloadIfLanguageChanged } from "@/features/language/useLanguageStore";
import { startReminderScheduler } from "@/features/notifications/scheduleReminders";
import { useOnboardingStore } from "@/features/onboarding/useOnboardingStore";
import {
	defineWeatherTask,
	startWeatherTaskSync,
} from "@/features/weather/weatherTask";
// Loaded eagerly so the saved theme is applied before the first render
import "@/features/theme/useThemeStore";
import { useCSSVariable } from "uniwind";
import { tabLabel } from "@/constants/tabs";
import { t } from "@/utils/i18n";
import { DUO_HEADER_OPTIONS, useIsIphoneDuo } from "@/utils/iphoneDuo";
import { useScreenSidePadding } from "@/utils/useEdgeToEdge";

defineWeatherTask();
startReminderScheduler();
startWeatherTaskSync();
// Android keeps the app running when the phone language changes
AppState.addEventListener("change", (state) => {
	if (state === "active") reloadIfLanguageChanged();
});

const useNavigationTheme = () => {
	const base = useColorScheme() === "dark" ? DarkTheme : DefaultTheme;
	const [primary, background, card, text, border] = useCSSVariable([
		"--color-primary",
		"--color-background",
		"--color-surface",
		"--color-foreground",
		"--color-line",
	]) as [string, string, string, string, string];
	return {
		...base,
		colors: { ...base.colors, primary, background, card, text, border },
	};
};

function RootLayout() {
	const navigationTheme = useNavigationTheme();
	const onboardingCompleted = useOnboardingStore((state) => state.completed);
	const { markInteractive } = useObserve();
	const { top } = useSafeAreaInsets();
	const isIphoneDuo = useIsIphoneDuo();
	const screenSidePadding = useScreenSidePadding();

	useEffect(() => {
		markInteractive();
	}, [markInteractive]);

	// The daily digest leads to the tasks of the day
	const notificationResponse = useLastNotificationResponse();
	useEffect(() => {
		if (notificationResponse?.actionIdentifier !== DEFAULT_ACTION_IDENTIFIER)
			return;
		clearLastNotificationResponse();
		router.navigate("/");
	}, [notificationResponse]);

	return (
		<GestureHandlerRootView style={{ flex: 1 }}>
			<ThemeProvider value={navigationTheme}>
				<KeyboardProvider>
					<BottomSheetModalProvider>
						<StatusBar style="auto" />
						<Stack
							screenOptions={{
								headerTitleStyle: {
									fontFamily: "Recoleta-SemiBold",
									fontSize: 20,
								},
								headerTitleAlign: "left",
								headerStyle: {
									backgroundColor: navigationTheme.colors.background,
								},
								headerShadowVisible: false,
								headerTintColor: navigationTheme.colors.text,
								headerBackButtonDisplayMode: "minimal",
								headerLeft:
									Platform.OS === "android" ? HeaderBackButton : undefined,
								// Keeps the content out of the iPhone Duo vertical rail
								contentStyle: screenSidePadding,
								...(isIphoneDuo ? DUO_HEADER_OPTIONS : {}),
							}}
						>
							<Stack.Protected guard={!onboardingCompleted}>
								<Stack.Screen name="welcome" options={{ headerShown: false }} />
							</Stack.Protected>
							<Stack.Protected guard={onboardingCompleted}>
								<Stack.Screen
									name="(tabs)"
									options={({ route }) => ({
										headerShown: false,
										// TabScreen leaves room for the rail: the native tab bar must stay at the edge
										contentStyle: {},
										// Names the tab in the menu of a long press on the back button
										title: tabLabel(getFocusedRouteNameFromRoute(route)),
									})}
								/>
							</Stack.Protected>
							<Stack.Screen
								name="settings/index"
								options={{ title: t("screens.settings") }}
							/>
							<Stack.Screen
								name="settings/notifications"
								options={{ title: t("screens.notifications") }}
							/>
							<Stack.Screen
								name="settings/location"
								options={{ title: t("screens.location") }}
							/>
							<Stack.Screen
								name="settings/home"
								options={{ title: t("screens.home") }}
							/>
							<Stack.Screen
								name="settings/ergonomics"
								options={{ title: t("screens.ergonomics") }}
							/>
							<Stack.Screen
								name="settings/plantnet"
								options={{ title: t("screens.plantnet") }}
							/>
							<Stack.Screen
								name="settings/backup"
								options={{ title: t("screens.backup") }}
							/>
							<Stack.Screen
								name="settings/about"
								options={{ title: t("screens.about") }}
							/>
							<Stack.Screen
								name="settings/changelog"
								options={{ title: t("screens.changelog") }}
							/>
							<Stack.Screen
								name="plant/new"
								options={{ title: t("screens.newPlant") }}
							/>
							<Stack.Screen
								name="plant/[id]/(sections)"
								options={{ title: "" }}
							/>
							<Stack.Screen
								name="plant/[id]/edit"
								options={{ title: t("screens.editPlant") }}
							/>
							<Stack.Screen
								name="plant/[id]/history-entry"
								options={{ title: t("screens.historyEntry") }}
							/>
							<Stack.Screen name="encyclopedia/[id]" options={{ title: "" }} />
							<Stack.Screen name="tips/[id]" options={{ title: "" }} />
							<Stack.Screen name="tips/category/[id]" />
							<Stack.Screen name="+not-found" options={{ title: "" }} />
						</Stack>
						<ForceUpdateSheet />
					</BottomSheetModalProvider>
				</KeyboardProvider>
			</ThemeProvider>
			<Toast config={toastConfig} topOffset={top + 8} />
		</GestureHandlerRootView>
	);
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
	useEffect(() => Observe.reportError(error), [error]);
	// Shown instead of the stack, so without its room for the iPhone Duo rail
	const screenSidePadding = useScreenSidePadding();

	return (
		<View className="flex-1" style={screenSidePadding}>
			<MessageScreen
				title={t("common.unexpectedError")}
				text={t("common.unexpectedErrorText")}
				action={{
					title: t("common.retry"),
					icon: "refresh-outline",
					onPress: retry,
				}}
			/>
		</View>
	);
}

export default ObserveRoot.wrap(RootLayout);
