import { Link } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { HeaderIconButton } from "@/components/HeaderIconButton";
import Text from "@/components/Text";
import { t } from "@/utils/i18n";
import { useIsIphoneDuo } from "@/utils/iphoneDuo";
import { useEdgeToEdge } from "@/utils/useEdgeToEdge";
import { useScreenInsets } from "@/utils/useScreenInsets";

// On a list of the screen, with the bleed of useEdgeToEdge: scrolls under the tab bar down to the screen edge
export const TAB_SCREEN_LIST_CLASS_NAME = "-mb-4";

type TabScreenProps = {
	title: string;
	subtitle?: string;
	headerAction?: ReactNode;
	showSettings?: boolean;
	// Scrolls the content, clearing this bottom space (the floating tab bar)
	scrollBottomInset?: number;
	children?: ReactNode;
};

export function TabScreen({
	title,
	subtitle,
	headerAction,
	showSettings = false,
	scrollBottomInset,
	children,
}: TabScreenProps) {
	const { top } = useScreenInsets();
	const isIphoneDuo = useIsIphoneDuo();
	// The iPhone Duo rail holds the status bar: the title sits as far from the top as the content from the subtitle, and the content scrolls up to the top
	const topSpacing = isIphoneDuo ? { paddingTop: 24 } : undefined;
	const { gutterStyle, scrollIndicatorProps } = useEdgeToEdge();
	const content = (
		<>
			<View className="flex-row items-start justify-between gap-4">
				<View className="flex-1">
					<Text
						accessibilityRole="header"
						className="font-recoleta text-page-title text-foreground"
					>
						{title}
					</Text>
					{subtitle && <Text className="text-base text-muted">{subtitle}</Text>}
				</View>
				<View className="-mr-2 flex-row">
					{headerAction}
					{showSettings && (
						<Link href="/settings" asChild>
							<HeaderIconButton
								icon="settings-outline"
								accessibilityLabel={t("common.settings")}
							/>
						</Link>
					)}
				</View>
			</View>
			{children}
		</>
	);

	return (
		<View style={{ flex: 1, paddingTop: top }}>
			{scrollBottomInset === undefined ? (
				<View className="flex-1 gap-6 py-4" style={[gutterStyle, topSpacing]}>
					{content}
				</View>
			) : (
				<ScrollView
					{...scrollIndicatorProps}
					contentContainerClassName="gap-6 py-4"
					contentContainerStyle={[
						gutterStyle,
						topSpacing,
						{ paddingBottom: scrollBottomInset },
					]}
				>
					{content}
				</ScrollView>
			)}
		</View>
	);
}
