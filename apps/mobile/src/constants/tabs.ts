import type { IoniconsIconName } from "@/components/ionicons";
import { t } from "@/utils/i18n";

type Tab = {
	name: string;
	href: "/" | "/garden" | "/care" | "/encyclopedia" | "/tips";
	label: string;
	icon: { default: IoniconsIconName; selected: IoniconsIconName };
};

export const tabs: Tab[] = [
	{
		name: "index",
		href: "/",
		label: t("tabs.today"),
		icon: { default: "calendar-outline", selected: "calendar" },
	},
	{
		name: "garden",
		href: "/garden",
		label: t("tabs.garden"),
		icon: { default: "leaf-outline", selected: "leaf" },
	},
	{
		name: "care",
		href: "/care",
		label: t("tabs.care"),
		icon: { default: "heart-outline", selected: "heart" },
	},
	{
		name: "encyclopedia",
		href: "/encyclopedia",
		label: t("tabs.encyclopedia"),
		icon: { default: "search-outline", selected: "search" },
	},
	{
		name: "tips",
		href: "/tips",
		label: t("tabs.tips"),
		icon: { default: "bookmarks-outline", selected: "bookmarks" },
	},
];

// Undefined until a tab is focused, the first one is then shown
export const tabLabel = (name: string | undefined) =>
	(tabs.find((tab) => tab.name === name) ?? tabs[0])?.label;
