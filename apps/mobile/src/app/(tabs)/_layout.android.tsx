import { TabList, TabSlot, Tabs, TabTrigger } from "expo-router/ui";
import { View } from "react-native";
import {
	TAB_BAR_SHADOW,
	TabBarIndicator,
	TabBarItem,
	useTabBarIndicator,
} from "@/components/TabBar";
import { tabs } from "@/constants/tabs";
import { useTabBarBottom } from "@/utils/tabBarOffset";

export default function TabsLayout() {
	const bottom = useTabBarBottom();
	const { moveIndicatorTo, indicatorStyle, indicatorTravel } =
		useTabBarIndicator();

	return (
		<Tabs style={{ flex: 1 }}>
			<TabSlot />
			{/* asChild so Uniwind styles a View rendered here: className is ignored on expo-router's own View */}
			<TabList asChild>
				<View
					className="absolute inset-x-5 flex-row rounded-full bg-surface p-1"
					style={{ bottom, boxShadow: TAB_BAR_SHADOW }}
				>
					{/* An overlay, not a border on the bar, so the indicator offsets stay unchanged */}
					<View
						pointerEvents="none"
						className="absolute inset-0 rounded-full dark:border dark:border-line"
					/>
					<TabBarIndicator style={indicatorStyle} />
					{tabs.map(({ name, href, label, icon }) => (
						<TabTrigger key={name} name={name} href={href} asChild>
							<TabBarItem
								label={label}
								icon={icon}
								onFocusedLayout={moveIndicatorTo}
								indicatorTravel={indicatorTravel}
							/>
						</TabTrigger>
					))}
				</View>
			</TabList>
		</Tabs>
	);
}
