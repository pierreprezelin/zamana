import { useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, {
	useAnimatedRef,
	useAnimatedScrollHandler,
	useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Button from "@/components/Button";
import { Ionicons, type IoniconsIconName } from "@/components/ionicons";
import Text from "@/components/Text";
import { useNotificationPermissionStore } from "@/features/notifications/useNotificationPermissionStore";
import { StepsIndicator } from "@/features/onboarding/components/StepsIndicator";
import { permissionStep } from "@/features/onboarding/permissionStep";
import { useOnboardingStore } from "@/features/onboarding/useOnboardingStore";
import { useLocationPermissionStore } from "@/features/weather/useLocationPermissionStore";
import { t } from "@/utils/i18n";
import { useScreenSidePadding } from "@/utils/useEdgeToEdge";

type Step = {
	key: "intro" | "reminders" | "weather" | "done";
	icon: IoniconsIconName;
};

const steps: Step[] = [
	{ key: "intro", icon: "leaf" },
	{ key: "reminders", icon: "notifications" },
	{ key: "weather", icon: "thermometer" },
	{ key: "done", icon: "heart" },
];

const lastStep = steps.length - 1;

type PermissionStepState = ReturnType<typeof permissionStep>;

const usePermissionSteps = () => {
	const notification = useNotificationPermissionStore();
	const location = useLocationPermissionStore();

	useEffect(() => {
		notification.refresh();
		location.refresh();
	}, [notification.refresh, location.refresh]);

	const steps: Partial<
		Record<
			Step["key"],
			{
				state: PermissionStepState;
				request: () => Promise<void>;
				grantedLabel: string;
			}
		>
	> = {
		reminders: {
			state: permissionStep(notification),
			request: notification.request,
			grantedLabel: t("welcome.reminders.granted"),
		},
		// The place is read once granted, the forecast only once an outdoor plant needs alerts
		weather: {
			state: permissionStep({
				granted: location.status === "granted",
				canAskAgain: location.canAskAgain,
			}),
			request: location.request,
			grantedLabel: t("welcome.weather.granted"),
		},
	};
	return steps;
};

export default function WelcomeScreen() {
	const { width: windowWidth } = useWindowDimensions();
	const insets = useSafeAreaInsets();
	// The root stack leaves room for the iPhone Duo rail: each page fills the rest
	const { paddingLeft, paddingRight } = useScreenSidePadding();
	const pageWidth = windowWidth - paddingLeft - paddingRight;
	const complete = useOnboardingStore((state) => state.complete);
	const scrollRef = useAnimatedRef<Animated.ScrollView>();
	const progress = useSharedValue(0);
	const permissionSteps = usePermissionSteps();
	const [currentStep, setCurrentStep] = useState(0);

	const onScroll = useAnimatedScrollHandler((event) => {
		progress.value = event.contentOffset.x / pageWidth;
	});

	// Folding the phone resizes the pages:
	// the pager stays on its step rather than between two.
	// biome-ignore lint/correctness/useExhaustiveDependencies: reruns when the page width changes only
	useEffect(() => {
		scrollRef.current?.scrollTo({
			x: currentStep * pageWidth,
			animated: false,
		});
	}, [pageWidth]);

	const goToStep = (step: number) => {
		setCurrentStep(step);
		scrollRef.current?.scrollTo({ x: step * pageWidth, animated: true });
	};

	return (
		<View
			className="flex-1 bg-background"
			style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
		>
			<View className="min-h-12 flex-row items-center justify-between px-4 pt-4">
				<StepsIndicator count={steps.length} progress={progress} />
				{currentStep === 0 && (
					<Button
						title={t("welcome.skip")}
						variant="ghost"
						className="-mr-2 min-h-8 rounded-xl px-2"
						pressedOpacity={0.5}
						hitSlop={8}
						onPress={complete}
					/>
				)}
			</View>
			<Animated.ScrollView
				ref={scrollRef}
				horizontal
				scrollEnabled={false}
				showsHorizontalScrollIndicator={false}
				onScroll={onScroll}
			>
				{steps.map((step, index) => {
					const permission = permissionSteps[step.key];
					return (
						<View
							key={step.key}
							style={{ width: pageWidth }}
							className="px-4"
							accessibilityElementsHidden={index !== currentStep}
							importantForAccessibility={
								index === currentStep ? "auto" : "no-hide-descendants"
							}
						>
							<View className="flex-1 items-center justify-center">
								<View className="size-16 items-center justify-center rounded-full bg-primary/5">
									<Ionicons
										name={step.icon}
										size={26}
										className="text-primary"
									/>
								</View>
								<Text
									accessibilityRole="header"
									className="mt-5 text-center font-recoleta text-page-title text-foreground"
								>
									{t(`welcome.${step.key}.title`)}
								</Text>
								<Text className="mt-5 px-5 text-center text-base text-muted">
									{t(`welcome.${step.key}.description`)}
								</Text>
							</View>
							{permission?.state === "granted" && (
								<View className="mb-4 flex-row items-center justify-center gap-2">
									<Ionicons
										name="checkmark-circle"
										size={20}
										className="text-success"
									/>
									<Text className="font-outfit-semibold text-success">
										{permission.grantedLabel}
									</Text>
								</View>
							)}
							<Button
								title={
									step.key === "intro" || step.key === "done"
										? t(`welcome.${step.key}.action`)
										: t("welcome.continue")
								}
								onPress={async () => {
									try {
										if (permission?.state === "ask") await permission.request();
									} finally {
										if (index === lastStep) complete();
										else goToStep(index + 1);
									}
								}}
							/>
						</View>
					);
				})}
			</Animated.ScrollView>
		</View>
	);
}
