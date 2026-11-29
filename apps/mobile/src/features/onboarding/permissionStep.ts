type Permission = { granted: boolean | null; canAskAgain: boolean };

// Once refused for good, the settings screen offers the way back, not the onboarding
export const permissionStep = ({ granted, canAskAgain }: Permission) => {
	if (granted) return "granted";
	return canAskAgain ? "ask" : "blocked";
};
