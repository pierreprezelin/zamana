import { File } from "expo-file-system";
import { ImageManipulator } from "expo-image-manipulator";
import {
	launchCameraAsync,
	launchImageLibraryAsync,
	requestCameraPermissionsAsync,
} from "expo-image-picker";
import { Platform } from "react-native";
import {
	centerCrop,
	deletePhoto,
	PhotoError,
	pickPhoto,
	savePhoto,
} from "@/features/plants/plantPhoto";

const mockCopy = jest.fn();
const mockDelete = jest.fn();
const mockSave = jest.fn(() =>
	Promise.resolve({ uri: "file:///cache/small.jpg" }),
);
const mockCrop = jest.fn();
const mockRelease = jest.fn();

// A 4000x3000 landscape photo
jest.mock("expo-image-manipulator", () => {
	const context = {
		crop: (rect: unknown) => {
			mockCrop(rect);
			return context;
		},
		renderAsync: () =>
			Promise.resolve({
				width: 4000,
				height: 3000,
				saveAsync: mockSave,
				release: mockRelease,
			}),
	};
	return {
		SaveFormat: { JPEG: "jpeg" },
		ImageManipulator: { manipulate: jest.fn(() => context) },
	};
});

jest.mock("expo-crypto", () => ({ randomUUID: () => "uuid" }));

jest.mock("expo-image-picker", () => ({
	launchCameraAsync: jest.fn(),
	launchImageLibraryAsync: jest.fn(),
	requestCameraPermissionsAsync: jest.fn(),
}));

jest.mock("expo-file-system", () => {
	class MockFile {
		static downloadFileAsync = jest.fn();
		name: string;
		copy(destination: MockFile) {
			return mockCopy(this.name, destination.name);
		}
		exists = true;
		delete = jest.fn(() => mockDelete(this.name));
		constructor(...parts: unknown[]) {
			this.name = String(parts.at(-1));
		}
	}
	class MockDirectory {
		create = jest.fn();
	}
	return { File: MockFile, Directory: MockDirectory, Paths: { document: "" } };
});

const download = File.downloadFileAsync as jest.Mock;

beforeEach(() => {
	jest.clearAllMocks();
	mockCrop.mockReset();
	download.mockReset();
	mockCopy.mockReset();
});

describe("savePhoto", () => {
	it("downloads a photo prefilled from the web", async () => {
		const url = "https://static.inaturalist.org/photos/1/large.jpg";

		expect(await savePhoto(url)).toBe("uuid.jpg");
		expect(download).toHaveBeenCalledWith(
			url,
			expect.any(File),
			expect.objectContaining({ signal: expect.any(AbortSignal) }),
		);
	});

	it("keeps a photo picked on the phone shrunk, as a JPEG without its metadata", async () => {
		expect(await savePhoto("file:///cache/picked.jpg")).toBe("uuid.jpg");
		expect(ImageManipulator.manipulate).toHaveBeenCalledWith(
			"file:///cache/picked.jpg",
			{ maxWidth: 1280, maxHeight: 1280 },
		);
		expect(mockSave).toHaveBeenCalledWith({ compress: 0.8, format: "jpeg" });
		expect(mockCopy).toHaveBeenCalledWith(
			"file:///cache/small.jpg",
			"uuid.jpg",
		);
		expect(download).not.toHaveBeenCalled();
	});

	it("fails when the download does, without leaving a partial file", async () => {
		download.mockImplementationOnce((_url, file: { delete: jest.Mock }) => {
			partial = file;
			return Promise.reject(new Error("offline"));
		});
		let partial: { delete: jest.Mock } | undefined;

		await expect(
			savePhoto("https://static.inaturalist.org/photos/1/large.jpg"),
		).rejects.toThrow("offline");
		expect(partial?.delete).toHaveBeenCalled();
	});

	it("stops a download heavier than a picked photo may be", async () => {
		download.mockImplementationOnce(
			(_url, _file, { onProgress, signal }) =>
				new Promise((_resolve, reject) => {
					signal.addEventListener("abort", () => reject(new Error("aborted")));
					onProgress({ bytesWritten: 3 * 1024 * 1024, totalBytes: -1 });
				}),
		);

		await expect(
			savePhoto("https://static.inaturalist.org/photos/1/original.jpg"),
		).rejects.toThrow();
	});

	it("gives up on a download that does not end", async () => {
		jest.useFakeTimers();
		download.mockImplementationOnce(
			(_url, _file, { signal }) =>
				new Promise((_resolve, reject) => {
					signal.addEventListener("abort", () => reject(new Error("aborted")));
				}),
		);

		const saving = savePhoto(
			"https://static.inaturalist.org/photos/1/large.jpg",
		);
		jest.advanceTimersByTime(30_000);

		await expect(saving).rejects.toThrow();
		jest.useRealTimers();
	});
});

describe("pickPhoto", () => {
	const picked = (fileSize: number) => ({
		canceled: false,
		assets: [{ uri: "file:///cache/picked.jpg", fileSize }],
	});

	it("fails when the camera access is denied", async () => {
		jest.mocked(requestCameraPermissionsAsync).mockResolvedValueOnce({
			granted: false,
		} as Awaited<ReturnType<typeof requestCameraPermissionsAsync>>);

		await expect(pickPhoto("camera", [1, 1])).rejects.toThrow(
			"L’accès à l’appareil photo a été refusé.",
		);
		expect(launchCameraAsync).not.toHaveBeenCalled();
	});

	it("tells the user, in their language, when the camera access is denied", async () => {
		jest.mocked(requestCameraPermissionsAsync).mockResolvedValueOnce({
			granted: false,
		} as Awaited<ReturnType<typeof requestCameraPermissionsAsync>>);

		await expect(pickPhoto("camera", [1, 1])).rejects.toBeInstanceOf(
			PhotoError,
		);
	});

	it("accepts a heavy photo, shrunk once saved", async () => {
		jest.replaceProperty(Platform, "OS", "android");
		jest
			.mocked(launchImageLibraryAsync)
			.mockResolvedValueOnce(
				picked(8 * 1024 * 1024) as Awaited<
					ReturnType<typeof launchImageLibraryAsync>
				>,
			);

		expect(await pickPhoto("library", [1, 1])).toBe("file:///cache/picked.jpg");
	});

	it("crops a photo from the library on Android", async () => {
		jest.replaceProperty(Platform, "OS", "android");
		jest
			.mocked(launchImageLibraryAsync)
			.mockResolvedValueOnce(
				picked(1024) as Awaited<ReturnType<typeof launchImageLibraryAsync>>,
			);

		await pickPhoto("library", [4, 3]);

		expect(launchImageLibraryAsync).toHaveBeenCalledWith(
			expect.objectContaining({ allowsEditing: true, aspect: [4, 3] }),
		);
	});

	// Cropping falls back to the legacy iOS picker, which returns no image from the library
	it("opens the current iOS library picker, without cropping", async () => {
		jest.replaceProperty(Platform, "OS", "ios");
		jest
			.mocked(launchImageLibraryAsync)
			.mockResolvedValueOnce(
				picked(1024) as Awaited<ReturnType<typeof launchImageLibraryAsync>>,
			);

		await pickPhoto("library", [1, 1]);

		expect(launchImageLibraryAsync).toHaveBeenCalledWith(
			expect.objectContaining({ allowsEditing: false }),
		);
	});

	// Below 1, the picker decodes and re-encodes the whole photo, like a 48MP one
	it("copies a photo from the iOS library as is, to crop it from a shrunk decode", async () => {
		jest.replaceProperty(Platform, "OS", "ios");
		jest
			.mocked(launchImageLibraryAsync)
			.mockResolvedValueOnce(
				picked(1024) as Awaited<ReturnType<typeof launchImageLibraryAsync>>,
			);

		await pickPhoto("library", [1, 1]);

		expect(launchImageLibraryAsync).toHaveBeenCalledWith(
			expect.objectContaining({ quality: 1 }),
		);
	});

	it("cuts a photo from the iOS library around its center, in the asked ratio", async () => {
		jest.replaceProperty(Platform, "OS", "ios");
		jest
			.mocked(launchImageLibraryAsync)
			.mockResolvedValueOnce(
				picked(1024) as Awaited<ReturnType<typeof launchImageLibraryAsync>>,
			);

		expect(await pickPhoto("library", [1, 1])).toBe("file:///cache/small.jpg");

		// Never decoded whole, like a 48MP photo would be
		expect(ImageManipulator.manipulate).toHaveBeenCalledWith(
			"file:///cache/picked.jpg",
			{ maxWidth: 2560, maxHeight: 2560 },
		);
		expect(mockCrop).toHaveBeenCalledWith({
			originX: 500,
			originY: 0,
			width: 3000,
			height: 3000,
		});
	});

	it("frees the decoded photos when the iOS crop fails", async () => {
		jest.replaceProperty(Platform, "OS", "ios");
		jest
			.mocked(launchImageLibraryAsync)
			.mockResolvedValueOnce(
				picked(1024) as Awaited<ReturnType<typeof launchImageLibraryAsync>>,
			);
		mockSave.mockRejectedValueOnce(new Error("disk full"));

		await expect(pickPhoto("library", [1, 1])).rejects.toThrow("disk full");

		expect(mockRelease).toHaveBeenCalledTimes(2);
	});

	it("leaves a photo picked on Android as cropped by the picker", async () => {
		jest.replaceProperty(Platform, "OS", "android");
		jest
			.mocked(launchImageLibraryAsync)
			.mockResolvedValueOnce(
				picked(1024) as Awaited<ReturnType<typeof launchImageLibraryAsync>>,
			);

		expect(await pickPhoto("library", [1, 1])).toBe("file:///cache/picked.jpg");
		expect(mockCrop).not.toHaveBeenCalled();
	});

	it("still crops a photo taken with the iOS camera", async () => {
		jest.replaceProperty(Platform, "OS", "ios");
		jest.mocked(requestCameraPermissionsAsync).mockResolvedValueOnce({
			granted: true,
		} as Awaited<ReturnType<typeof requestCameraPermissionsAsync>>);
		jest
			.mocked(launchCameraAsync)
			.mockResolvedValueOnce(
				picked(1024) as Awaited<ReturnType<typeof launchCameraAsync>>,
			);

		await pickPhoto("camera", [1, 1]);

		expect(launchCameraAsync).toHaveBeenCalledWith(
			expect.objectContaining({ allowsEditing: true }),
		);
	});
});

describe("centerCrop", () => {
	it.each([
		[
			4000,
			3000,
			[1, 1],
			{ originX: 500, originY: 0, width: 3000, height: 3000 },
		],
		[
			3000,
			4000,
			[1, 1],
			{ originX: 0, originY: 500, width: 3000, height: 3000 },
		],
		[
			3000,
			3000,
			[3, 2],
			{ originX: 0, originY: 500, width: 3000, height: 2000 },
		],
		[
			4001,
			3000,
			[1, 1],
			{ originX: 500, originY: 0, width: 3000, height: 3000 },
		],
	] as const)(
		"keeps the largest %ix%i area in the ratio %p",
		(width, height, aspect, rect) => {
			expect(centerCrop(width, height, [...aspect])).toEqual(rect);
		},
	);
});

describe("deletePhoto", () => {
	it("deletes a photo saved by the app", () => {
		deletePhoto("0b4e7c8a-1f2d-4e5a-9b6c-7d8e9f0a1b2c.jpg");
		expect(mockDelete).toHaveBeenCalledWith(
			"0b4e7c8a-1f2d-4e5a-9b6c-7d8e9f0a1b2c.jpg",
		);
	});

	it.each(["../zamana.db", "../../plants/x.jpg", "photo.png", ""])(
		"never deletes %p, which no photo of the app is named",
		(name) => {
			deletePhoto(name);
			expect(mockDelete).not.toHaveBeenCalled();
		},
	);
});
