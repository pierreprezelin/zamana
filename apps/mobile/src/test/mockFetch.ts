export const mockFetch = (body: unknown, status = 200) => {
	globalThis.fetch = jest.fn(() =>
		Promise.resolve({
			ok: status >= 200 && status < 300,
			status,
			json: () => Promise.resolve(body),
		}),
	) as jest.Mock;
};
