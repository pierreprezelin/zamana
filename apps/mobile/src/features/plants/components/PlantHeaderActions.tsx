import { Link, router, Stack } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
import { Platform, View } from "react-native";
import { HeaderIconButton } from "@/components/HeaderIconButton";
import type { IoniconsIconName } from "@/components/ionicons";
import { t } from "@/utils/i18n";
import { useIsIphoneDuo } from "@/utils/iphoneDuo";

type SFSymbol = NonNullable<
	ComponentProps<typeof Stack.Toolbar.Button>["icon"]
>;

export type PlantHeaderAction = {
	icon: IoniconsIconName;
	// Glyph about as big as the 17×16 back arrow
	iconSize: number;
	// In the iPhone Duo rail, which only takes native items
	sfSymbol: SFSymbol;
	label: string;
} & (
	| { path: "/edit" | "/history-entry" }
	// Opens a sheet of the section itself, which reads this param
	| { params: { manage: "true" } }
);

type PlantHeaderActionsProps = {
	plantId: string;
	action: PlantHeaderAction | undefined;
	onParams: (params: { manage: "true" }) => void;
	headerTitle: () => ReactNode;
};

// Shortcuts on the right of the header, aligned with the back arrow, then duplicate
export function PlantHeaderActions({
	plantId,
	action,
	onParams,
	headerTitle,
}: PlantHeaderActionsProps) {
	const isIphoneDuo = useIsIphoneDuo();
	const duplicateHref = {
		pathname: "/plant/new",
		params: { from: plantId },
	} as const;

	if (isIphoneDuo) {
		return (
			<>
				{/* Cleared rather than left out, in case the rail shows up with the plant open */}
				<Stack.Screen
					options={{ headerTitle: undefined, headerRight: undefined }}
				/>
				{/* Native items join the back button in the rail, and the empty header folds away */}
				<Stack.Toolbar placement="right">
					{action && (
						<Stack.Toolbar.Button
							icon={action.sfSymbol}
							accessibilityLabel={action.label}
							onPress={() =>
								"path" in action
									? router.push(`/plant/${plantId}${action.path}`)
									: onParams(action.params)
							}
						/>
					)}
					<Stack.Toolbar.Button
						icon="plus.square.on.square"
						accessibilityLabel={t("plant.info.duplicate")}
						onPress={() => router.push(duplicateHref)}
					/>
				</Stack.Toolbar>
			</>
		);
	}

	return (
		<Stack.Screen
			options={{
				headerTitle,
				headerRight: () => (
					// The negative margin aligns the icons with the gutter on Android, on iOS it pushes them out of the glass bubble
					<View
						className={Platform.OS === "ios" ? "flex-row" : "-mr-3 flex-row"}
					>
						{action &&
							("path" in action ? (
								<Link href={`/plant/${plantId}${action.path}`} asChild>
									<HeaderIconButton
										icon={action.icon}
										iconSize={action.iconSize}
										accessibilityLabel={action.label}
									/>
								</Link>
							) : (
								<HeaderIconButton
									icon={action.icon}
									iconSize={action.iconSize}
									accessibilityLabel={action.label}
									onPress={() => onParams(action.params)}
								/>
							))}
						<Link href={duplicateHref} asChild>
							<HeaderIconButton
								icon="copy-outline"
								iconSize={20}
								accessibilityLabel={t("plant.info.duplicate")}
							/>
						</Link>
					</View>
				),
			}}
		/>
	);
}
