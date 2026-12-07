import { Keyboard, View } from "react-native";
import Pressable from "@/components/Pressable";
import Text from "@/components/Text";
import type { Taxon } from "@/features/encyclopedia/inaturalist";
import { PlantPhoto } from "@/features/plants/components/PlantPhoto";
import { t } from "@/utils/i18n";
import { twMerge } from "@/utils/twMerge";

type NameSuggestionsProps = {
	taxa: Taxon[];
	onPick: (taxon: Taxon) => void;
};

export function NameSuggestions({ taxa, onPick }: NameSuggestionsProps) {
	if (taxa.length === 0) return null;

	return (
		<View className="mt-2 overflow-hidden rounded-xl border border-line bg-surface">
			{taxa.map((taxon, index) => (
				<Pressable
					key={taxon.id}
					accessibilityRole="button"
					accessibilityLabel={`${taxon.name}, ${taxon.scientificName}`}
					pressedOpacity={0.5}
					className={twMerge(
						"flex-row items-center gap-3 px-3 py-2",
						index > 0 && "border-t border-line",
					)}
					// Otherwise iOS keeps the keyboard over the rest of the form
					onPress={() => {
						Keyboard.dismiss();
						onPick(taxon);
					}}
				>
					<PlantPhoto
						url={taxon.photo?.thumbnailUrl}
						className="size-9"
						iconSize={18}
					/>
					<View className="flex-1">
						<Text
							numberOfLines={1}
							className="font-outfit-semibold text-foreground"
						>
							{taxon.name}
						</Text>
						<Text numberOfLines={1} className="text-xs text-muted">
							{taxon.scientificName}
						</Text>
						{taxon.matchedAlias && (
							<Text numberOfLines={1} className="text-xs text-muted">
								{t("encyclopedia.otherName", { name: taxon.matchedAlias })}
							</Text>
						)}
					</View>
				</Pressable>
			))}
		</View>
	);
}
