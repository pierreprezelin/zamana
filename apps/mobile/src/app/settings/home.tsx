import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LargeTitleScrollView } from "@/components/LargeTitle";
import ToggleRow from "@/components/ToggleRow";
import { useNewPlantStore } from "@/features/plants/useNewPlantStore";
import { TipsPreferences } from "@/features/tips/components/TipsPreferences";
import { t } from "@/utils/i18n";

export default function HomeSettingsScreen() {
	const { bottom } = useSafeAreaInsets();
	const newPlantEnabled = useNewPlantStore((state) => state.enabled);
	const setNewPlantEnabled = useNewPlantStore((state) => state.setEnabled);

	return (
		<LargeTitleScrollView
			title={t("screens.home")}
			contentContainerClassName="grow gap-6 p-4"
			contentContainerStyle={{ paddingBottom: bottom + 16 }}
		>
			<ToggleRow
				label={t("plant.newPlantCard.show")}
				helper={t("plant.newPlantCard.showHelper")}
				value={newPlantEnabled}
				onChange={setNewPlantEnabled}
			/>
			<TipsPreferences />
		</LargeTitleScrollView>
	);
}
