import { AppState } from "react-native";
import { locale, t } from "@/utils/i18n";

const pad = (value: number) => String(value).padStart(2, "0");

// Local date, toISOString would shift it to UTC
export const toISODate = (date: Date) =>
	`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// ISO strings sort by time as plain text, without the cost of a locale comparison
export const compareISO = (a: string, b: string) =>
	a < b ? -1 : a > b ? 1 : 0;

export const parseISODate = (isoDate: string) => {
	const [year = 1970, month = 1, day = 1] = isoDate.split("-").map(Number);
	return new Date(year, month - 1, day);
};

const formatters = new Map<string, Intl.DateTimeFormat>();
// A formatter keeps the time zone it was built in, and the user may have traveled meanwhile
AppState.addEventListener("change", (status) => {
	if (status === "active") formatters.clear();
});

// Building a formatter is costly, and lists format a date on each row
export const dateFormatter = (options: Intl.DateTimeFormatOptions) => {
	const key = `${locale()}|${JSON.stringify(options)}`;
	let formatter = formatters.get(key);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat(locale(), options);
		formatters.set(key, formatter);
	}
	return formatter;
};

export const formatDate = (isoDate: string) =>
	dateFormatter({ day: "numeric", month: "long", year: "numeric" }).format(
		parseISODate(isoDate),
	);

const atTime = (hours: number, minutes = 0) =>
	new Date(2000, 0, 1, hours, minutes);

// French writes "9 h 05", Intl would give "09:05"
export const formatTime = (hours: number, minutes: number) =>
	locale() === "fr"
		? `${hours} h ${pad(minutes)}`
		: dateFormatter({ hour: "numeric", minute: "2-digit" }).format(
				atTime(hours, minutes),
			);

export const formatHour = (hours: number) =>
	locale() === "fr"
		? `${hours} h`
		: dateFormatter({ hour: "numeric" }).format(atTime(hours));

export const formatDateTime = (timestamp: string) => {
	const date = new Date(timestamp);
	return t("common.dateTime", {
		date: formatDate(toISODate(date)),
		time: formatTime(date.getHours(), date.getMinutes()),
	});
};
