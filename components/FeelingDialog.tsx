"use client";

import type { Feeling } from "@/lib/types";
import Dialog from "./Dialog";
import Comments from "./Comments";
import LikeButton, { type LikeState } from "./LikeButton";
import ReportButton from "./ReportButton";
import ShareButton from "./ShareButton";
import TimeAgo from "./TimeAgo";

export function FeelingText({ feeling }: { feeling: Feeling }) {
  return (
    <div>
      {feeling.recipient && <p className="mb-3 break-words text-soft">To {feeling.recipient}</p>}
      <p className={`leading-relaxed break-words whitespace-pre-wrap ${feeling.content.length > 300 ? "text-lg" : "text-2xl"}`}>
        {feeling.content}
      </p>
    </div>
  );
}

export function FeelingMeta({ feeling, onLike }: { feeling: Feeling; onLike: (state: LikeState) => void }) {
  return (
    <div className="flex flex-wrap items-center text-sm text-soft">
      <span className="mr-auto">
        <TimeAgo iso={feeling.created_at} />
        {feeling.mood && ` · ${feeling.mood}`}
      </span>
      <ShareButton feeling={feeling} />
      <ReportButton type="feeling" id={feeling.id} />
      <LikeButton type="feeling" item={feeling} onChange={onLike} />
    </div>
  );
}

export default function FeelingDialog({
  feeling,
  onClose,
  onUpdate,
  onAnother,
}: {
  feeling: Feeling;
  onClose: () => void;
  onUpdate: (changes: Partial<Feeling>) => void;
  onAnother?: () => void;
}) {
  return (
    <Dialog label="One feeling and its comments" onClose={onClose} className="max-w-2xl max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:rounded-none max-sm:border-0">
      <div className="flex max-h-[90dvh] flex-col max-sm:h-full max-sm:max-h-none">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 z-10 grid size-10 place-items-center rounded-full bg-card text-soft hover:text-ink"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-none stroke-current" strokeWidth={1.75} strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <div className="space-y-6 overflow-y-auto p-5 sm:p-8">
          <div className="pr-8">
            <FeelingText feeling={feeling} />
          </div>
          {onAnother && <button type="button" onClick={onAnother} className="btn">Read another</button>}
          <FeelingMeta feeling={feeling} onLike={onUpdate} />
          <hr className="border-line" />
          <Comments key={feeling.id} feelingId={feeling.id} open={feeling.allow_replies} onCount={(comment_count) => onUpdate({ comment_count })} />
        </div>
      </div>
    </Dialog>
  );
}
