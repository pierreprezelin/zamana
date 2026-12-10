import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import Button from "@/components/Button";
import { Ionicons } from "@/components/ionicons";
import Pressable from "@/components/Pressable";
import Text from "@/components/Text";
import { PhotoSourceSheet } from "@/features/plants/components/PhotoSourceSheet";
import { PlantPhoto } from "@/features/plants/components/PlantPhoto";
import { useGridTileWidth } from "@/features/plants/useGridTileWidth";
import { t } from "@/utils/i18n";

type PhotoPickerProps = {
	uri: string | null;
	onChange: (uri: string | null) => void;
	// Crop ratio, square by default like the garden tiles
	aspect?: [number, number];
};

export function PhotoPicker({
	uri,
	onChange,
	aspect = [1, 1],
}: PhotoPickerProps) {
	const sheetRef = useRef<BottomSheetModal>(null);
	const tileWidth = useGridTileWidth();
	// The previous state stays until the photo is ready: a failed import has nothing to undo
	const [importing, setImporting] = useState(false);

	return (
		<View>
			{uri ? (
				// As wide as a tile of the garden grid, in the crop ratio
				<View className="flex-row items-center gap-4">
					<Pressable
						accessibilityRole="button"
						accessibilityLabel={t("plant.photo.change")}
						pressedOpacity={0.75}
						disabled={importing}
						onPress={() => sheetRef.current?.present()}
						className="rounded-2xl"
						style={{ width: tileWidth, aspectRatio: aspect[0] / aspect[1] }}
					>
						<PlantPhoto
							url={uri}
							loading={importing}
							className="size-full rounded-2xl"
						/>
					</Pressable>
					<View className="items-start">
						<Button
							variant="ghost"
							title={t("plant.photo.importAnother")}
							textClassName="text-accent"
							// Same side padding as the ~14px left above and below the label
							className="border border-dashed border-primary px-3.5"
							disabled={importing}
							onPress={() => sheetRef.current?.present()}
						/>
						<Button
							variant="ghostDanger"
							title={t("plant.photo.delete")}
							className="h-auto px-0"
							// No top slop: it would cover the button right above
							hitSlop={{ bottom: 12, left: 12, right: 12 }}
							disabled={importing}
							onPress={() => onChange(null)}
						/>
					</View>
				</View>
			) : (
				<Pressable
					accessibilityRole="button"
					accessibilityLabel={t(
						importing ? "plant.photo.importing" : "plant.photo.add",
					)}
					pressedOpacity={0.75}
					disabled={importing}
					onPress={() => sheetRef.current?.present()}
					className="items-center justify-center rounded-2xl border border-dashed border-primary bg-primary-tint"
					// Same height as an imported square photo
					style={{ height: tileWidth }}
				>
					{importing ? (
						<ActivityIndicator
							className="mb-2"
							colorClassName="accent-primary"
						/>
					) : (
						<Ionicons
							name="camera-outline"
							size={24}
							className="mb-2 text-primary"
						/>
					)}
					<Text className="text-foreground">
						{t(importing ? "plant.photo.importing" : "plant.photo.add")}
					</Text>
				</Pressable>
			)}
			<PhotoSourceSheet
				sheetRef={sheetRef}
				aspect={aspect}
				onPicked={onChange}
				onImporting={setImporting}
			/>
		</View>
	);
}
