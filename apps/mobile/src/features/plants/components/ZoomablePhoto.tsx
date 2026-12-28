import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { type ReactNode, useState } from "react";
import { Modal, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@/components/ionicons";
import Pressable from "@/components/Pressable";
import { t } from "@/utils/i18n";

type ZoomablePhotoProps = {
	uri: string;
	loaded: boolean;
	className?: string;
	children: ReactNode;
};

export function ZoomablePhoto({
	uri,
	loaded,
	className,
	children,
}: ZoomablePhotoProps) {
	const [open, setOpen] = useState(false);
	const { top, right } = useSafeAreaInsets();
	const enlarge = () => {
		// The Android modal copies the style in place when it opens, before the StatusBar below applies
		StatusBar.setStyle("light");
		setOpen(true);
	};
	const close = () => setOpen(false);

	return (
		<>
			<Pressable
				accessible={loaded}
				pointerEvents={loaded ? "auto" : "none"}
				accessibilityRole="imagebutton"
				accessibilityLabel={t("plant.photo.enlarge")}
				pressedOpacity={0.75}
				className={className}
				onPress={enlarge}
			>
				{children}
			</Pressable>
			<Modal
				visible={open}
				animationType="fade"
				backdropColor="black"
				// The iPhone Duo opens in landscape
				supportedOrientations={["portrait", "landscape"]}
				statusBarTranslucent
				navigationBarTranslucent
				onRequestClose={close}
			>
				{open && <StatusBar style="light" />}
				<Image
					source={{ uri }}
					contentFit="contain"
					style={StyleSheet.absoluteFill}
				/>
				<Pressable
					accessibilityRole="button"
					accessibilityLabel={t("common.close")}
					pressedOpacity={0.5}
					hitSlop={8}
					className="absolute size-10 items-center justify-center rounded-full bg-black/50"
					style={{ top: top + 8, right: right + 16 }}
					onPress={close}
				>
					<Ionicons name="close" size={24} className="text-white" />
				</Pressable>
			</Modal>
		</>
	);
}
