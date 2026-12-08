// GENERATED from team/entities/reactions.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.

/** Comment reaction — One row per (user, comment). Create/delete the row; then update comment.likeCount. */
export interface Reaction {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  userId: string;
  commentId: string;
  type: 'like' | 'love' | 'helpful' | 'funny';
}

/** Payload for creating a Reaction (id and timestamps are added for you). */
export type NewReaction = Omit<Reaction, 'id' | 'createdAt' | 'updatedAt'>;
