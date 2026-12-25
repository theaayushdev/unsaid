export const MOODS = ["Missing", "Letting go", "Gratitude", "Uncertain"] as const;
export const MAX_FEELING = 800;
export const MAX_COMMENT = 500;
export const MAX_RECIPIENT = 40;
export const MAX_SEAL_YEARS = 10;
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
  recipient: string | null;
  allow_replies: boolean;
  created_at: string;
  like_count: number;
  comment_count: number;
  liked: boolean;
};

export type Comment = {
  id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  like_count: number;
  liked: boolean;
};

/** What a writer sees through their private link. */
export type OwnFeeling = { feeling: Feeling; state: "public" | "sealed" | "hidden" };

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
