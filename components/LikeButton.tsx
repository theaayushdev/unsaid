"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import type { ItemType } from "@/lib/types";

export type LikeState = { liked: boolean; like_count: number };

export default function LikeButton({
  type,
  item,
  onChange,
}: {
  type: ItemType;
  item: LikeState & { id: string };
  onChange: (state: LikeState) => void;
}) {
  const [busy, setBusy] = useState(false);
  const { liked, like_count } = item;

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    // Shown straight away, undone if it fails.
    onChange({ liked: !liked, like_count: Math.max(0, like_count + (liked ? -1 : 1)) });
    try {
      await api("likes", "POST", { type, id: item.id, liked: !liked });
    } catch {
      onChange({ liked, like_count });
    }
    setBusy(false);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={liked}
      aria-label={`I felt this. ${like_count} so far`}
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-sm tabular-nums transition-colors ${
        liked ? "text-felt" : "text-soft hover:text-ink"
      }`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className={`size-5 stroke-current ${liked ? "fill-current" : "fill-none"}`} strokeWidth={1.75} strokeLinejoin="round">
        <path d="M12 20.5s-7.5-4.6-9-9.3C2 7.8 4 5 7 5c2.1 0 3.9 1.2 5 3 1.1-1.8 2.9-3 5-3 3 0 5 2.8 4 6.2-1.5 4.7-9 9.3-9 9.3Z" />
      </svg>
      {like_count > 0 && like_count}
    </button>
  );
}
