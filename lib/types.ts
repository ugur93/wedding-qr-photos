/** "audio" is a voice message: only the couple can hear it. */
export type MediaType = "photo" | "video" | "audio";
export type PostStatus = "approved" | "pending" | "hidden";

/** A post as stored in the database. */
export interface PostRecord {
  id: string;
  guest_name: string;
  message: string;
  type: MediaType;
  media_key: string;
  thumb_key: string | null;
  width: number | null;
  height: number | null;
  size: number;
  likes: number;
  status: PostStatus;
  highlight?: boolean;
  created_at: string;
}

/** A post as sent to the browser. */
export interface Post {
  id: string;
  guestName: string;
  message: string;
  type: MediaType;
  mediaUrl: string;
  thumbUrl: string | null;
  width: number | null;
  height: number | null;
  likes: number;
  commentCount: number;
  status: PostStatus;
  /** Picked by the couple. */
  highlight: boolean;
  createdAt: string;
}

/** A comment as stored in the database. */
export interface CommentRecord {
  id: string;
  post_id: string;
  guest_name: string;
  text: string;
  created_at: string;
}

/** A comment as sent to the browser. */
export interface Comment {
  id: string;
  postId: string;
  guestName: string;
  text: string;
  createdAt: string;
}
