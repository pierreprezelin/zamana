import { act, renderHook } from "@testing-library/react-native";
import {
	searchFirstPage,
	type Taxon,
} from "@/features/encyclopedia/inaturalist";
import { useNameSuggestions } from "@/features/encyclopedia/useNameSuggestions";
import { SEARCH_DELAY_MS } from "@/utils/useDebouncedSearch";

jest.mock("@/features/encyclopedia/inaturalist", () => ({
	searchFirstPage: jest.fn(),
}));

jest.useFakeTimers();

const mockedSearch = searchFirstPage as jest.Mock;

const taxon = (id: number): Taxon => ({
	id,
	name: `Plante ${id}`,
	scientificName: `Planta ${id}`,
	family: null,
	photo: null,
	guessedType: null,
});

const settle = () =>
	act(async () => {
		jest.advanceTimersByTime(SEARCH_DELAY_MS);
	});

beforeEach(() => mockedSearch.mockReset());

describe("useNameSuggestions", () => {
	it("suggests nothing under 2 characters", async () => {
		const { result } = await renderHook(() => useNameSuggestions("f"));

		await settle();

		expect(mockedSearch).not.toHaveBeenCalled();
		expect(result.current).toEqual({
			taxa: [],
			loading: false,
			noResult: false,
		});
	});

	it("suggests the first 5 plants found", async () => {
		const taxa = [1, 2, 3, 4, 5, 6, 7].map(taxon);
		mockedSearch.mockResolvedValue({ total: 7, taxa });
		const { result } = await renderHook(() => useNameSuggestions("ficus"));

		await settle();

		expect(result.current).toEqual({
			taxa: taxa.slice(0, 5),
			loading: false,
			noResult: false,
		});
	});

	it("suggests nothing when the search fails", async () => {
		mockedSearch.mockRejectedValue(new Error("offline"));
		const { result } = await renderHook(() => useNameSuggestions("ficus"));

		await settle();

		expect(result.current).toEqual({
			taxa: [],
			loading: false,
			noResult: false,
		});
	});

	it("tells when no plant is found", async () => {
		mockedSearch.mockResolvedValue({ total: 0, taxa: [] });
		const { result } = await renderHook(() => useNameSuggestions("zzz"));

		await settle();

		expect(result.current.noResult).toBe(true);
	});

	it("tells while searching", async () => {
		mockedSearch.mockReturnValue(new Promise(() => {}));
		const { result } = await renderHook(() => useNameSuggestions("ficus"));

		expect(result.current.loading).toBe(true);
	});
});
