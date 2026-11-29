import { BottomSheetTextInput } from "@gorhom/bottom-sheet";
import {
	ActivityIndicator,
	TextInput,
	type TextInputProps,
	View,
} from "react-native";
import { withUniwind } from "uniwind";
import Text from "@/components/Text";
import { twMerge } from "@/utils/twMerge";

const StyledBottomSheetTextInput = withUniwind(BottomSheetTextInput);

interface FieldInputProps extends TextInputProps {
	error?: string;
	// The bottom sheet needs its own input to move above the keyboard
	inBottomSheet?: boolean;
	// Set on a field searching as the user types, to keep room for the indicator
	loading?: boolean;
}

export default function FieldInput({
	error,
	inBottomSheet = false,
	loading,
	className,
	...props
}: FieldInputProps) {
	const Input = inBottomSheet ? StyledBottomSheetTextInput : TextInput;

	return (
		<View className="gap-1">
			<View className="justify-center">
				<Input
					placeholderTextColorClassName="accent-placeholder"
					className={twMerge(
						"h-12 rounded-xl border bg-surface px-4 font-outfit text-sm text-foreground",
						error ? "border-danger" : "border-border",
						loading !== undefined && "pr-12",
						className,
					)}
					{...props}
				/>
				{loading && (
					<ActivityIndicator
						colorClassName="accent-foreground"
						className="absolute right-4"
					/>
				)}
			</View>
			{error && <Text className="text-xs text-danger">{error}</Text>}
		</View>
	);
}
