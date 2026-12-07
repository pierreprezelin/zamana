import { useHeaderHeight } from "expo-router/react-navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, ScrollView, View } from "react-native";
import Toast from "react-native-toast-message";
import Button from "@/components/Button";
import CreditLink from "@/components/CreditLink";
import FieldInput from "@/components/FieldInput";
import FieldLabel from "@/components/FieldLabel";
import { Ionicons, type IoniconsIconName } from "@/components/ionicons";
import StickyActionBar from "@/components/StickyActionBar";
import Text from "@/components/Text";
import { LimitedInfoNote } from "@/features/encyclopedia/components/LimitedInfoNote";
import { maskKey } from "@/features/identification/apiKey";
import {
	type ConnectResult,
	checkApiKey,
	connectApiKey,
	type KeyCheck,
	storeQuota,
} from "@/features/identification/connectApiKey";
import {
	isExhausted,
	nextReset,
	type Quota,
	todayQuota,
} from "@/features/identification/quota";
import { usePlantNetStore } from "@/features/identification/usePlantNetStore";
import { locale, t } from "@/utils/i18n";
import { showErrorToast } from "@/utils/toast";

const ACCOUNT_URL = "https://my.plantnet.org/";
// Shaped like a real key, to show what to paste
const KEY_EXAMPLE = "2b10AbCdEfGhIjKlMnOpQrSt";

type TestStatus = "testing" | KeyCheck["status"];

// One line whatever the status, so that the content below does not move
const testFeedback: Record<
	TestStatus,
	{ icon: IoniconsIconName; className: string }
> = {
	testing: { icon: "sync-outline", className: "text-muted" },
	valid: { icon: "checkmark-circle", className: "text-success" },
	invalidKey: { icon: "close-circle", className: "text-danger" },
	offline: { icon: "cloud-offline-outline", className: "text-muted" },
	unknown: { icon: "alert-circle-outline", className: "text-danger" },
};

export default function PlantNetSettingsScreen() {
	const headerHeight = useHeaderHeight();
	const apiKey = usePlantNetStore((state) => state.apiKey);
	const quota = todayQuota(
		usePlantNetStore((state) => state.quota),
		new Date(),
	);
	const [draft, setDraft] = useState("");
	const [keyError, setKeyError] = useState<string>();
	const [saving, setSaving] = useState(false);
	// The return key and the button can both submit before a render
	const savingRef = useRef(false);
	const [status, setStatus] = useState<TestStatus>("testing");

	// The key may have been deleted or replaced while it was tested
	const test = async (key: string) => {
		setStatus("testing");
		const check = await checkApiKey(key);
		if (usePlantNetStore.getState().apiKey !== key) return;
		if (check.status === "valid") storeQuota(check.quota);
		setStatus(check.status);
	};

	// The quota moves with every identification, even from another device
	// biome-ignore lint/correctness/useExhaustiveDependencies: refreshed once, on opening
	useEffect(() => {
		if (apiKey) test(apiKey);
	}, []);

	// The keyboard stays up while Pl@ntNet checks the key, to correct it if refused
	const save = async () => {
		if (savingRef.current) return;
		savingRef.current = true;
		setSaving(true);
		const result = await connectApiKey(draft)
			.catch((): ConnectResult => "failed")
			.finally(() => {
				savingRef.current = false;
				setSaving(false);
			});
		if (result === "invalid") {
			setKeyError(t("identification.settings.invalidFormat"));
		} else if (result === "invalidKey") {
			setKeyError(t("identification.settings.test.invalidKey"));
		} else if (result === "failed") {
			showErrorToast(t("common.saveFailed"));
		} else if (result === "saved" || result === "quotaExceeded") {
			Keyboard.dismiss();
			setStatus("valid");
			setDraft("");
			Toast.show({
				type: result === "saved" ? "success" : "info",
				text1: t(
					result === "saved"
						? "identification.settings.keySaved"
						: "identification.settings.keySavedQuotaExceeded",
				),
			});
		} else {
			showErrorToast(t(`identification.settings.test.${result}`));
		}
	};

	const feedback = testFeedback[status];

	return (
		<KeyboardAvoidingView
			behavior="padding"
			keyboardVerticalOffset={headerHeight}
			className="flex-1"
		>
			<ScrollView
				keyboardShouldPersistTaps="handled"
				contentContainerClassName="gap-6 p-4"
			>
				<Text className="text-muted">{t("identification.settings.intro")}</Text>

				{!apiKey && (
					<View className="gap-3">
						<Step number={1} text={t("identification.settings.stepAccount")}>
							<CreditLink
								label={t("identification.settings.openAccount")}
								url={ACCOUNT_URL}
								textClassName="text-primary"
							/>
						</Step>
						<Step number={2} text={t("identification.settings.stepPaste")} />
					</View>
				)}

				<View>
					<FieldLabel>{t("identification.settings.keyLabel")}</FieldLabel>
					{apiKey ? (
						<View className="gap-1">
							<View
								accessible
								accessibilityLabel={`${t("identification.settings.keyLabel")}, ${maskKey(apiKey)}`}
								className="h-12 flex-row items-center justify-between rounded-xl bg-primary-tint px-4"
							>
								<Text className="text-sm text-muted">{maskKey(apiKey)}</Text>
								<Ionicons
									name="lock-closed-outline"
									size={16}
									className="text-muted"
								/>
							</View>
							<Text className="text-xs text-muted">
								{t("identification.settings.keyHidden")}
							</Text>
						</View>
					) : (
						<FieldInput
							value={draft}
							// Frozen while checked, without editable={false} that would close the keyboard
							onChangeText={(text) => {
								if (savingRef.current) return;
								setDraft(text);
								setKeyError(undefined);
							}}
							placeholder={KEY_EXAMPLE}
							accessibilityLabel={t("identification.settings.keyLabel")}
							autoCapitalize="none"
							autoComplete="off"
							// Shown to check it, but kept out of what the keyboard learns
							autoCorrect={false}
							spellCheck={false}
							keyboardType="visible-password"
							maxLength={100}
							returnKeyType="done"
							submitBehavior="submit"
							onSubmitEditing={save}
							error={keyError}
						/>
					)}
				</View>

				{apiKey && (
					<QuotaGauge
						quota={quota}
						status={
							<View className="flex-shrink flex-row items-center gap-1">
								<Ionicons
									name={feedback.icon}
									size={14}
									className={feedback.className}
								/>
								<Text
									className={`flex-shrink text-right text-xs ${feedback.className}`}
								>
									{t(`identification.settings.test.${status}`)}
								</Text>
							</View>
						}
					/>
				)}

				<LimitedInfoNote message={t("identification.settings.privacy")} />
			</ScrollView>

			<StickyActionBar>
				{apiKey ? (
					<>
						<Button
							icon="pulse-outline"
							title={t("identification.settings.testKey")}
							loading={status === "testing"}
							onPress={() => test(apiKey)}
						/>
						<Button
							variant="ghostDanger"
							title={t("identification.settings.deleteKey")}
							onPress={async () => {
								try {
									await usePlantNetStore.getState().clearApiKey();
								} catch {
									showErrorToast(t("identification.settings.deleteFailed"));
								}
							}}
						/>
					</>
				) : (
					<Button
						title={t("identification.settings.saveKey")}
						disabled={!draft.trim()}
						loading={saving}
						onPress={save}
					/>
				)}
			</StickyActionBar>
		</KeyboardAvoidingView>
	);
}

function Step({
	number,
	text,
	children,
}: {
	number: number;
	text: string;
	children?: ReactNode;
}) {
	return (
		<View className="flex-row gap-3">
			<View className="size-6 items-center justify-center rounded-full bg-primary-tint">
				<Text className="font-outfit-semibold text-xs text-primary">
					{number}
				</Text>
			</View>
			<View className="flex-1 items-start gap-1">
				<Text className="text-foreground">{text}</Text>
				{children}
			</View>
		</View>
	);
}

// The test status of the key sits next to the reset time, or alone before the quota is known
function QuotaGauge({
	quota,
	status,
}: {
	quota: Quota | null;
	status: ReactNode;
}) {
	if (!quota) return status;
	const exhausted = isExhausted(quota);
	const used = quota.total > 0 ? Math.min(1, quota.count / quota.total) : 1;
	const resetAt = nextReset(new Date()).toLocaleTimeString(locale(), {
		hour: "2-digit",
		minute: "2-digit",
	});

	return (
		<View className="gap-2">
			<View className="flex-row justify-between gap-4">
				<Text className="font-outfit-semibold text-foreground">
					{t("identification.settings.quotaCount", {
						count: quota.count,
						total: quota.total,
					})}
				</Text>
				{exhausted && (
					<Text className="text-danger">
						{t("identification.settings.quotaExhausted")}
					</Text>
				)}
			</View>
			<View
				accessible
				accessibilityRole="progressbar"
				accessibilityValue={{ min: 0, max: quota.total, now: quota.count }}
				className="h-2 overflow-hidden rounded-full bg-primary-tint"
			>
				<View
					className={`h-full rounded-full ${exhausted ? "bg-danger" : "bg-primary"}`}
					style={{ width: `${used * 100}%` }}
				/>
			</View>
			<View className="flex-row justify-between gap-4">
				<Text className="text-xs text-muted">
					{t("identification.settings.quotaReset", { time: resetAt })}
				</Text>
				{status}
			</View>
		</View>
	);
}
