"use client";

import type { Feeling } from "@/lib/types";
import LikeButton from "./LikeButton";
import ShareButton from "./ShareButton";
import TimeAgo from "./TimeAgo";

const isLong = (text: string) => text.length > 320 || text.split("\n").length > 9;

export default function FeelingCard({
  feeling,
  onOpen,
  onUpdate,
  onRecipient,
  onTakeBack,
}: {
  feeling: Feeling;
  onOpen: () => void;
  onUpdate: (changes: Partial<Feeling>) => void;
  onRecipient: (recipient: string) => void;
  onTakeBack?: () => void;
}) {
  const long = isLong(feeling.content);

  return (
    <article className="flex flex-col rounded-2xl border-2 border-ink bg-card p-6 dark:border-line">
      <div className="mb-4 flex justify-between gap-4 text-sm text-soft">
        <TimeAgo iso={feeling.created_at} />
        {feeling.mood && <span>{feeling.mood}</span>}
      </div>

      {feeling.recipient && (
        <button
          type="button"
          onClick={() => onRecipient(feeling.recipient!)}
          className="link mb-2 max-w-full self-start text-left font-serif text-lg break-words"
        >
          To {feeling.recipient}
        </button>
      )}
      <p className={`leading-relaxed break-words whitespace-pre-wrap ${long ? "line-clamp-[9]" : ""}`}>
        {feeling.content}
      </p>
      {long && (
        <button type="button" onClick={onOpen} className="link mt-2 self-start text-sm">
          Read all of it
        </button>
      )}

      <div className="mt-auto -mx-2 -mb-3 flex items-center pt-5 text-sm text-soft">
        <LikeButton type="feeling" item={feeling} onChange={onUpdate} />
        {(feeling.allow_replies || feeling.comment_count > 0) && (
          <button
            type="button"
            onClick={onOpen}
            aria-label={`Open echoes. ${feeling.comment_count} so far`}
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
            {feeling.comment_count}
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
