import { View } from "react-native";
import Button from "@/components/Button";
import { Ionicons } from "@/components/ionicons";
import Text from "@/components/Text";
import { t } from "@/utils/i18n";

type AppliedSuggestionNoteProps = {
	needsApplied: boolean;
	onApplyNeeds: () => void;
};

// Renaming a plant keeps its settings, unless the user asks for the encyclopedia ones
export function AppliedSuggestionNote({
	needsApplied,
	onApplyNeeds,
}: AppliedSuggestionNoteProps) {
	if (needsApplied) {
		return (
			// Its own key: Android loses the radius of a view whose background changes in place
			<View
				key="applied"
				className="mt-2 flex-row gap-3 rounded-2xl border border-success bg-success-tint p-4"
			>
				<Ionicons name="checkmark-circle" size={20} className="text-success" />
				<Text className="flex-1 font-outfit-semibold text-success">
					{t("plant.form.suggestion.needsApplied")}
				</Text>
			</View>
		);
	}

	return (
		<View
			key="kept"
			className="mt-2 gap-3 rounded-2xl border border-info bg-info-tint p-4"
		>
			<View className="flex-row gap-3">
				<Ionicons name="information-circle" size={20} className="text-info" />
				<Text className="flex-1 font-outfit-semibold text-info">
					{t("plant.form.suggestion.settingsKept")}
				</Text>
			</View>
			<Button
				variant="info"
				size="small"
				title={t("plant.form.suggestion.applyNeeds")}
				onPress={onApplyNeeds}
			/>
		</View>
	);
}
