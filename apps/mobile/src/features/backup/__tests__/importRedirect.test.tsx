import { act, fireEvent, render } from "@testing-library/react-native";
import { File } from "expo-file-system";
import { router } from "expo-router";
import BackupScreen from "@/app/settings/backup";
import type { ConfirmSheet } from "@/components/ConfirmSheet";
import { readBackup, restoreBackup } from "@/features/backup/backup";
import { t } from "@/utils/i18n";

let mockConfirmImport: () => void | Promise<void>;

jest.mock("expo-router", () => ({ router: { dismissTo: jest.fn() } }));
jest.mock("expo-file-system", () => ({ File: { pickFileAsync: jest.fn() } }));
jest.mock("react-native-toast-message", () => ({ show: jest.fn() }));
jest.mock("@/features/backup/backup", () => ({
	readBackup: jest.fn(),
	restoreBackup: jest.fn(),
}));
jest.mock("@/features/plants/plantPhoto", () => ({ deleteFile: jest.fn() }));
jest.mock("@/features/plants/usePlantStore", () => ({
	usePlantStore: () => 0,
}));
jest.mock("@/components/Button", () => ({
	__esModule: true,
	default: ({ title, onPress }: { title: string; onPress: () => void }) => {
		const { Text } = jest.requireActual("react-native");
		return <Text onPress={onPress}>{title}</Text>;
	},
}));
jest.mock("@/components/KeyboardFormLayout", () => ({
	__esModule: true,
	default: ({ actions, children }: Record<string, React.ReactNode>) => (
		<>
			{actions}
			{children}
		</>
	),
}));
jest.mock("@/components/ConfirmSheet", () => ({
	ConfirmSheet: ({ onConfirm }: React.ComponentProps<typeof ConfirmSheet>) => {
		mockConfirmImport = onConfirm;
		return null;
	},
}));

const openScreenWithPickedFile = async () => {
	const screen = await render(<BackupScreen />);
	await fireEvent.press(screen.getByText(t("backup.import.title")));
	return screen;
};

beforeEach(() => {
	jest.clearAllMocks();
	jest
		.mocked(File.pickFileAsync)
		.mockResolvedValue({ canceled: false, result: {} } as never);
	jest.mocked(readBackup).mockResolvedValue({ tables: { plant: [] } } as never);
	jest.mocked(restoreBackup).mockResolvedValue(undefined as never);
});

describe("after a garden import", () => {
	it("opens the garden on the current plants, the imported ones", async () => {
		await openScreenWithPickedFile();

		await act(async () => mockConfirmImport());

		expect(router.dismissTo).toHaveBeenCalledWith({
			pathname: "/garden",
			params: { tab: "current" },
		});
	});

	it("stays where the user went when they left during the import", async () => {
		let finishImport = () => {};
		jest.mocked(restoreBackup).mockReturnValue(
			new Promise<void>((resolve) => {
				finishImport = resolve;
			}) as never,
		);
		const screen = await openScreenWithPickedFile();
		const importing = mockConfirmImport();

		await screen.unmount();
		await act(async () => {
			finishImport();
			await importing;
		});

		expect(restoreBackup).toHaveBeenCalledTimes(1);
		expect(router.dismissTo).not.toHaveBeenCalled();
	});
});
