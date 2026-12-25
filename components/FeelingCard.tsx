"use client";

import type { Feeling } from "@/lib/types";
import LikeButton from "./LikeButton";
import ShareButton from "./ShareButton";
import TimeAgo from "./TimeAgo";

const isLong = (text: string) => text.length > 260 || text.split("\n").length > 9;

export default function FeelingCard({
  feeling,
  onOpen,
  onComments,
  onUpdate,
  onRecipient,
  onTakeBack,
}: {
  feeling: Feeling;
  onOpen: () => void;
  onComments: () => void;
  onUpdate: (changes: Partial<Feeling>) => void;
  onRecipient: (recipient: string) => void;
  onTakeBack?: () => void;
}) {
  const long = isLong(feeling.content);

  return (
    <article className="relative flex flex-col rounded-2xl border border-line bg-card p-5 sm:p-6 transition-colors hover:border-soft">
      {/* Covers the card, so tapping anywhere opens the post. The other buttons sit above it. */}
      <button type="button" onClick={onOpen} aria-label="Open post" className="absolute inset-0 rounded-2xl" />
      <p className="mb-4 text-sm text-soft">
        <TimeAgo iso={feeling.created_at} />
        {feeling.mood && ` · ${feeling.mood}`}
      </p>

      {feeling.recipient && (
        <button
          type="button"
          onClick={() => onRecipient(feeling.recipient!)}
          className="link relative py-2 -mt-2 max-w-full self-start text-left text-soft break-words"
        >
          To {feeling.recipient}
        </button>
      )}
      <p
        className={`text-lg leading-relaxed break-words whitespace-pre-wrap ${long ? "line-clamp-[9]" : ""}`}
      >
        {feeling.content}
      </p>
      {long && (
        <button type="button" onClick={onOpen} className="link relative py-2.5 self-start text-sm">
          Read all of it
        </button>
      )}

      <div className="pointer-events-none relative mt-auto -mx-2 -mb-3 flex flex-wrap items-center *:pointer-events-auto pt-5 text-sm text-soft">
        <LikeButton type="feeling" item={feeling} onChange={onUpdate} />
        {(feeling.allow_replies || feeling.comment_count > 0) && (
          <button
            type="button"
            onClick={onComments}
            aria-label={`Open comments. ${feeling.comment_count} so far`}
            className="inline-flex min-h-10 items-center gap-1.5 px-2 tabular-nums hover:text-ink"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-5 fill-none stroke-current"
              strokeWidth={1.75}
              strokeLinejoin="round"
            >
              <path d="M4 5h16v11H10l-4 4v-4H4z" />
            </svg>
            {feeling.comment_count > 0 && feeling.comment_count}
          </button>
        )}
        <span className="ml-auto">
          <ShareButton feeling={feeling} />
        </span>
        {onTakeBack && (
          <button type="button" onClick={onTakeBack} className="min-h-10 px-2 hover:text-ink">
            Take back
          </button>
        )}
      </div>
    </article>
  );
}
