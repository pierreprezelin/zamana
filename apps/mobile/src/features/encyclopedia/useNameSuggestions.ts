import { searchFirstPage } from "@/features/encyclopedia/inaturalist";
import { useDebouncedSearch } from "@/utils/useDebouncedSearch";

const SUGGESTIONS_COUNT = 5;

// The former suggestions stay while the next ones load, so the list does not flicker
export const useNameSuggestions = (query: string) => {
	const { status, result } = useDebouncedSearch(query, searchFirstPage);
	const taxa = (result?.taxa ?? []).slice(0, SUGGESTIONS_COUNT);
	return {
		taxa,
		loading: status === "loading",
		noResult: status === "success" && taxa.length === 0,
	};
};
