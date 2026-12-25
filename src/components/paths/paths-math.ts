// Sums for the map of reading paths. Pure, so tests can load this file straight.

/** How many stops of a line can be read in full in the time there is. */
export const fitsIn = (ends: readonly number[], minutes: number): number => ends.filter((end) => end <= minutes).length
