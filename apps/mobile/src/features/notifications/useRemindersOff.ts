import { useNotificationPermissionStore } from "@/features/notifications/useNotificationPermissionStore";
import { useNotificationPreferencesStore } from "@/features/notifications/useNotificationPreferencesStore";
import { t } from "@/utils/i18n";

export type RemindersOffReason = "disabledInSettings" | "notAllowed";

export const remindersOffReason = (
	enabled: boolean,
	granted: boolean | null,
): RemindersOffReason | null => {
	if (!enabled) return "disabledInSettings";
	if (granted === false) return "notAllowed";
	return null;
};

// Why no reminder will reach the user, if any, and how to turn them back on
export const useRemindersOff = () => {
	const enabled = useNotificationPreferencesStore(
		(state) => state.remindersEnabled,
	);
	const granted = useNotificationPermissionStore((state) => state.granted);
	const canAskAgain = useNotificationPermissionStore(
		(state) => state.canAskAgain,
	);
	// The system no longer asks: the button opens its settings
	const blocked = granted === false && !canAskAgain;
	const leadsToPrompt = granted === false && canAskAgain;

	const enableTitle = () => {
		if (leadsToPrompt) return t("notifications.continue");
		if (blocked) return t("notifications.openSettings");
		return t("notifications.enable");
	};

	return {
		reason: remindersOffReason(enabled, granted),
		leadsToPrompt,
		enableTitle: enableTitle(),
		enable: async () => {
			useNotificationPreferencesStore.getState().setRemindersEnabled(true);
			if (!granted) await useNotificationPermissionStore.getState().request();
		},
	};
};
