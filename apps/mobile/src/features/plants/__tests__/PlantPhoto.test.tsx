import { act, fireEvent, render } from "@testing-library/react-native";
import type { Modal } from "react-native";
import { PlantPhoto } from "@/features/plants/components/PlantPhoto";
import { t } from "@/utils/i18n";

const mockRequestClose = { current: () => {} };

jest.mock("uniwind", () => ({
	withUniwind: (component: unknown) => component,
}));
jest.mock("expo-image", () => ({
	Image: (props: object) => {
		const { View } = jest.requireActual("react-native");
		return <View testID="image" {...props} />;
	},
}));
jest.mock("@/components/ionicons", () => ({ Ionicons: () => null }));
jest.mock("@/components/Skeleton", () => ({
	__esModule: true,
	default: () => null,
}));
jest.mock("@/components/Pressable", () => ({
	__esModule: true,
	default: jest.requireActual("react-native").Pressable,
}));
jest.mock("@/features/plants/plantPhoto", () => ({
	photoUri: (filename: string) => `file:///plants/${filename}`,
}));
jest.mock("react-native-safe-area-context", () => ({
	useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("react-native/Libraries/Modal/Modal", () => ({
	__esModule: true,
	default: ({
		visible,
		onRequestClose,
		children,
	}: React.ComponentProps<typeof Modal>) => {
		mockRequestClose.current = onRequestClose as () => void;
		return visible ? children : null;
	},
}));

const enlarge = t("plant.photo.enlarge");
const close = t("common.close");

const openPhoto = async () => {
	const screen = await render(<PlantPhoto photo="a.jpg" zoomable />);
	await fireEvent(screen.getByTestId("image"), "load");
	await fireEvent.press(screen.getByLabelText(enlarge));
	return screen;
};

describe("a zoomable photo", () => {
	it("opens whole in full screen, then closes with the button", async () => {
		const screen = await openPhoto();

		expect(screen.getAllByTestId("image").at(-1)?.props).toMatchObject({
			source: { uri: "file:///plants/a.jpg" },
			contentFit: "contain",
		});

		await fireEvent.press(screen.getByLabelText(close));

		expect(screen.queryByLabelText(close)).toBeNull();
	});

	it("stays open after a tap on the full screen photo", async () => {
		const screen = await openPhoto();

		await fireEvent.press(screen.getAllByTestId("image").at(-1) as never);

		expect(screen.getByLabelText(close)).toBeTruthy();
	});

	it("closes with the Android back button", async () => {
		const screen = await openPhoto();

		await act(async () => mockRequestClose.current());

		expect(screen.queryByLabelText(close)).toBeNull();
	});

	it("cannot be opened before it is loaded", async () => {
		const screen = await render(<PlantPhoto photo="a.jpg" zoomable />);

		await fireEvent.press(screen.getByLabelText(enlarge));

		expect(screen.queryByLabelText(close)).toBeNull();
	});

	it("cannot be opened when missing", async () => {
		const screen = await render(<PlantPhoto photo={null} zoomable />);

		expect(screen.queryByLabelText(enlarge)).toBeNull();
	});

	it("cannot be opened once its loading failed", async () => {
		const screen = await render(
			<PlantPhoto url="https://example.com/a.jpg" zoomable />,
		);
		expect(screen.getByLabelText(enlarge)).toBeTruthy();

		await fireEvent(screen.getByTestId("image"), "error");

		expect(screen.queryByLabelText(enlarge)).toBeNull();
	});
});

it("leaves the tap to the parent by default", async () => {
	const screen = await render(<PlantPhoto photo="a.jpg" />);

	expect(screen.queryByLabelText(enlarge)).toBeNull();
});
