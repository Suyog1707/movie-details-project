/** The parts of a title kept next to a record, so lists do not call TMDB for every row. */
export const snapshotFields = {
  title: { type: String },
  year: { type: String },
  poster: { type: String },
  backdrop: { type: String },
  rating: { type: Number },
};

export type Snapshot = {
  title?: string | null;
  year?: string | null;
  poster?: string | null;
  backdrop?: string | null;
  rating?: number | null;
};
