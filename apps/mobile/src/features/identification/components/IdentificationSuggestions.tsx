import { View } from "react-native";
import { ChipTabs } from "@/components/ChipTabs";
import CreditLink from "@/components/CreditLink";
import {
	PLANTNET_URL,
	type Suggestion,
} from "@/features/identification/plantnet";
import { locale, t } from "@/utils/i18n";

type IdentificationSuggestionsProps = {
	suggestions: Suggestion[];
	selected: string;
	onSelect: (suggestion: Suggestion) => void;
};

const percent = (score: number) =>
	score.toLocaleString(locale(), { style: "percent" });

export function IdentificationSuggestions({
	suggestions,
	selected,
	onSelect,
}: IdentificationSuggestionsProps) {
	return (
		<View className="gap-2">
			<ChipTabs
				tabs={suggestions.map(({ scientificName, score }) => ({
					key: scientificName,
					label: `${scientificName} · ${percent(score)}`,
				}))}
				selected={selected.trim()}
				onSelect={(key) => {
					const suggestion = suggestions.find(
						({ scientificName }) => scientificName === key,
					);
					if (suggestion) onSelect(suggestion);
				}}
			/>
			<View className="items-start">
				<CreditLink label={t("identification.credit")} url={PLANTNET_URL} />
			</View>
		</View>
	);
}
