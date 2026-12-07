import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { NativeTabs } from "expo-router/native-tabs";
import { useCSSVariable } from "uniwind";
import { tabs } from "@/constants/tabs";
import { selectionFeedback } from "@/utils/haptics";

export default function TabsLayout() {
	// Unlike Android, not white in dark mode: iOS 26 liquid glass already draws the unselected tabs in white
	const tintColor = useCSSVariable("--color-primary") as string;

	return (
		<NativeTabs
			tintColor={tintColor}
			labelStyle={{ fontFamily: "Outfit-Regular" }}
		>
			{tabs.map(({ name, label, icon }) => (
				<NativeTabs.Trigger
					key={name}
					name={name}
					// Each screen clears the tab bar itself, with useTabBarOffset
					disableAutomaticContentInsets
					listeners={{ tabPress: () => selectionFeedback() }}
				>
					<NativeTabs.Trigger.Icon
						renderingMode="template"
						src={{
							default: (
								<NativeTabs.Trigger.VectorIcon
									family={Ionicons}
									name={icon.default}
								/>
							),
							selected: (
								<NativeTabs.Trigger.VectorIcon
									family={Ionicons}
									name={icon.selected}
								/>
							),
						}}
					/>
					<NativeTabs.Trigger.Label>{label}</NativeTabs.Trigger.Label>
				</NativeTabs.Trigger>
			))}
		</NativeTabs>
	);
}
