import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type {
	ToastConfig,
	ToastConfigParams,
} from "react-native-toast-message";
import { Ionicons, type IoniconsIconName } from "@/components/ionicons";
import { TAB_BAR_SHADOW } from "@/components/TabBar";
import Text from "@/components/Text";
import { twMerge } from "@/utils/twMerge";
import { useScreenGutter } from "@/utils/useEdgeToEdge";

const variants: Record<
	string,
	{ className: string; iconClassName: string; icon: IoniconsIconName }
> = {
	success: {
		className: "border-success bg-success-tint",
		iconClassName: "text-success",
		icon: "checkmark-circle",
	},
	error: {
		className: "border-danger bg-danger-tint",
		iconClassName: "text-danger",
		icon: "alert-circle",
	},
	info: {
		className: "border-info bg-info-tint",
		iconClassName: "text-info",
		icon: "information-circle",
	},
};

type ToastProps = (typeof variants)[string] & { text1?: string };

function Toast({ className, iconClassName, icon, text1 }: ToastProps) {
	// Shown over every screen: clears the iPhone Duo rail itself
	const { left, right } = useSafeAreaInsets();
	const gutter = useScreenGutter();
	return (
		<View
			className={twMerge(
				"flex-row items-center gap-2 self-stretch rounded-2xl border px-4 py-3",
				className,
			)}
			style={{
				boxShadow: TAB_BAR_SHADOW,
				marginLeft: gutter + left,
				marginRight: gutter + right,
			}}
		>
			<Ionicons name={icon} size={20} className={iconClassName} />
			<Text className="flex-1 font-outfit-semibold text-foreground">
				{text1}
			</Text>
		</View>
	);
}

const renderToast =
	(variant: (typeof variants)[string]) =>
	({ text1 }: ToastConfigParams<unknown>) => (
		<Toast {...variant} text1={text1} />
	);

export const toastConfig: ToastConfig = Object.fromEntries(
	Object.entries(variants).map(([type, variant]) => [
		type,
		renderToast(variant),
	]),
);
