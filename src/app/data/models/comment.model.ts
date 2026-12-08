// GENERATED from team/entities/comments.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.

/** Social comment — Social-style comments with replies. Replies are separate rows with `parentId`. */
export interface Comment {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  targetType: 'product' | 'service' | 'venue' | 'catering' | 'company';
  targetId: string;
  userId: string;
  user: {
    displayName: string;
    avatarUrl?: string;
  };
  parentId?: string; // set when this is a reply
  body: string;
  likeCount: number; // denormalised counter
  status: 'visible' | 'hidden' | 'flagged';
}

/** Payload for creating a Comment (id and timestamps are added for you). */
export type NewComment = Omit<Comment, 'id' | 'createdAt' | 'updatedAt'>;
