import { permissionStep } from "@/features/onboarding/permissionStep";

describe("permissionStep", () => {
	it("only confirms a permission already granted", () => {
		expect(permissionStep({ granted: true, canAskAgain: true })).toBe(
			"granted",
		);
	});

	it("asks for a permission the system can still ask for", () => {
		expect(permissionStep({ granted: false, canAskAgain: true })).toBe("ask");
		expect(permissionStep({ granted: null, canAskAgain: true })).toBe("ask");
	});

	it("moves on without sending to the system settings once refused for good", () => {
		expect(permissionStep({ granted: false, canAskAgain: false })).toBe(
			"blocked",
		);
	});
});
