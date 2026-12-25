export const MOODS = ["Missing", "Letting go", "Gratitude", "Uncertain"] as const;
export const MAX_FEELING = 800;
export const MAX_COMMENT = 500;
export const REPORT_REASONS = [
  "Identifies someone",
  "Hateful or abusive",
  "Threat or danger",
  "Spam",
] as const;

export type ItemType = "feeling" | "comment";

export type Feeling = {
  id: string;
  content: string;
  mood: string | null;
  created_at: string;
  like_count: number;
  comment_count: number;
  liked: boolean;
};

export type Comment = {
  id: string;
  content: string;
  created_at: string;
  like_count: number;
  liked: boolean;
};

export type FeedPage = { feelings: Feeling[]; next: string | null };

export type AdminView = "reported" | "hidden" | "posts" | "comments";
export type AdminAction = "approve" | "hide" | "delete";
export type AdminItem = {
  type: ItemType;
  id: string;
  content: string;
  created_at: string;
  hidden: boolean;
  reviewed: boolean;
  reasons: string[];
};
