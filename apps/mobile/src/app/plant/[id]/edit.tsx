import { useLocalSearchParams } from "expo-router";
import { PlantForm } from "@/features/plants/components/PlantForm";
import { isFormSection } from "@/features/plants/plantForm";
import { usePlant } from "@/features/plants/usePlantStore";
import { t } from "@/utils/i18n";

export default function EditPlantScreen() {
	const { id, section } = useLocalSearchParams<{
		id: string;
		section?: string;
	}>();
	const plant = usePlant(id);

	// The plant was just deleted, the screen is being dismissed
	if (!plant) return null;

	return (
		<PlantForm
			title={t("screens.editPlant")}
			plant={plant}
			openSection={isFormSection(section) ? section : undefined}
		/>
	);
}
