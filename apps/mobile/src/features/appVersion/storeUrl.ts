import { Platform } from "react-native";

export const STORE_URL = Platform.select({
	ios: "itms-apps://apps.apple.com/app/id6842439892",
	default: "market://details?id=com.pierreprezelin.zamana",
});
