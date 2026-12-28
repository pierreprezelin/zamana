type ScrollRow = {
	contentWidth: number;
	windowWidth: number;
	// The insets of the window, like the iPhone Duo rail the row runs under
	left: number;
	right: number;
};

// iOS does not clamp the offset: the first and last items would leave a gap
export const centeredScrollOffset = (
	item: { x: number; width: number },
	{ contentWidth, windowWidth, left, right }: ScrollRow,
) => {
	const visibleWidth = windowWidth - left - right;
	const centered = item.x + item.width / 2 - left - visibleWidth / 2;
	return Math.max(0, Math.min(centered, contentWidth - windowWidth));
};
