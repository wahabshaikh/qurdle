// The web preview relies on the browser's HTTP cache.
export const cachedUri = (_url: string): string | null => null;
export const cache = async (_url: string): Promise<string | null> => null;
