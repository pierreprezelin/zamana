import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { File } from "expo-file-system";
import { router } from "expo-router";
import { type ReactNode, useRef, useState } from "react";
import { Platform, View } from "react-native";
import Toast from "react-native-toast-message";
import Button from "@/components/Button";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import KeyboardFormLayout from "@/components/KeyboardFormLayout";
import Text from "@/components/Text";
import {
	BackupError,
	exportBackup,
	type ReadBackup,
	readBackup,
	restoreBackup,
} from "@/features/backup/backup";
import { deleteFile } from "@/features/plants/plantPhoto";
import { usePlantStore } from "@/features/plants/usePlantStore";
import { pluralForm, t } from "@/utils/i18n";
import { showErrorToast } from "@/utils/toast";
import { useIsMounted } from "@/utils/useIsMounted";

type Picked = { file: File; backup: ReadBackup };

// iOS hands over a copy of the picked file, which would stay in the app's storage with the whole garden.
// Android hands over the file itself, which is not the app's to delete
const forgetFile = (file: File) => {
	if (Platform.OS === "ios") deleteFile(file);
};

// Its own message for a file that is not a backup, or too new to read
const importError = (error: unknown) =>
	t(
		error instanceof BackupError
			? error.reason === "tooNew"
				? "backup.import.tooNew"
				: "backup.import.invalid"
			: "backup.import.failed",
	);

const plantCount = (amount: number) =>
	t(`garden.plantCount.${pluralForm(amount)}`, { amount });

type SectionProps = { title: string; children: ReactNode };

function Section({ title, children }: SectionProps) {
	return (
		<View className="gap-3">
			<Text
				accessibilityRole="header"
				className="font-recoleta text-card-title text-foreground"
			>
				{title}
			</Text>
			{children}
		</View>
	);
}

export default function BackupScreen() {
	const currentPlants = usePlantStore((state) => state.plants.length);
	const sheetRef = useRef<BottomSheetModal>(null);
	const [picked, setPicked] = useState<Picked>();
	const [exporting, setExporting] = useState(false);
	const [importing, setImporting] = useState(false);
	const mounted = useIsMounted();

	const exportGarden = async () => {
		setExporting(true);
		try {
			await exportBackup();
		} catch {
			showErrorToast(t("backup.export.failed"));
		} finally {
			setExporting(false);
		}
	};

	const readPicked = async () => {
		try {
			// Any file: a .zamana file has no type the picker knows, its content is checked instead
			const result = await File.pickFileAsync();
			if (result.canceled) return;
			try {
				setPicked({
					file: result.result,
					backup: await readBackup(result.result),
				});
			} catch (error) {
				forgetFile(result.result);
				throw error;
			}
			sheetRef.current?.present();
		} catch (error) {
			showErrorToast(importError(error));
		}
	};

	// A second tap would open a second picker
	const pickBackup = async () => {
		setImporting(true);
		try {
			await readPicked();
		} finally {
			setImporting(false);
		}
	};

	const forgetPicked = () => {
		sheetRef.current?.dismiss();
		if (picked) forgetFile(picked.file);
		setPicked(undefined);
	};

	const restore = async () => {
		if (!picked) return;
		try {
			await restoreBackup(picked.file, picked.backup);
			forgetPicked();
			if (mounted.current) {
				router.dismissTo({ pathname: "/garden", params: { tab: "current" } });
			}
			Toast.show({
				type: "success",
				text1: t("backup.import.done", {
					plants: plantCount(picked.backup.tables.plant.length),
				}),
			});
		} catch (error) {
			showErrorToast(importError(error));
		}
	};

	return (
		<KeyboardFormLayout
			title={t("screens.backup")}
			contentContainerClassName="gap-6 p-4"
			actions={
				<>
					<Button
						icon="share-outline"
						title={t("backup.export.title")}
						loading={exporting}
						onPress={exportGarden}
					/>
					<Button
						variant="ghost"
						icon="download-outline"
						title={t("backup.import.title")}
						loading={importing}
						onPress={pickBackup}
					/>
				</>
			}
		>
			<Section title={t("backup.why.title")}>
				<Text className="text-muted">{t("backup.why.text")}</Text>
			</Section>
			<Section title={t("backup.included.title")}>
				<Text className="text-muted">{t("backup.included.text")}</Text>
			</Section>
			<Section title={t("backup.excluded.title")}>
				<Text className="text-muted">{t("backup.excluded.settings")}</Text>
				<Text className="text-muted">{t("backup.excluded.plantnet")}</Text>
				<Text className="text-muted">{t("backup.excluded.encyclopedia")}</Text>
			</Section>
			<ConfirmSheet
				ref={sheetRef}
				title={t("backup.import.confirmTitle")}
				description={t("backup.import.description", {
					current: plantCount(currentPlants),
					incoming: plantCount(picked?.backup.tables.plant.length ?? 0),
				})}
				confirmLabel={t("backup.import.confirm")}
				confirmVariant="danger"
				onConfirm={restore}
				onCancel={forgetPicked}
			/>
		</KeyboardFormLayout>
	);
}
