/** The lists a user can save titles to. */
export const SAVED_LISTS = ["watchlist", "favorites"] as const;
export type SavedList = (typeof SAVED_LISTS)[number];

export const isSavedList = (value: string): value is SavedList => SAVED_LISTS.some((list) => list === value);
