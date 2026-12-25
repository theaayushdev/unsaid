"use client";

import { useCallback, useEffect, useState } from "react";
import { api, messageOf } from "@/lib/client";
import { mentionsCrisis } from "@/lib/safety";
import { MAX_COMMENT, type Comment } from "@/lib/types";
import CareNote from "./CareNote";
import LikeButton, { type LikeState } from "./LikeButton";
import ReportButton from "./ReportButton";
import TimeAgo from "./TimeAgo";

// Every item hangs off one line that runs down from whatever it answers.
const BRANCH =
  "relative pt-4 pl-7 sm:pl-9 before:absolute before:top-0 before:left-2 before:h-8 before:w-3.5 sm:before:w-5 before:rounded-bl-xl before:border-b before:border-l before:border-soft/50 not-last:after:absolute not-last:after:top-5 not-last:after:bottom-0 not-last:after:left-2 not-last:after:border-l not-last:after:border-soft/50";

type Thread = { id: string; comment: Comment | null; replies: Comment[] };

/** Groups replies under their comment. The comment is null when it was hidden or removed. */
function toThreads(comments: Comment[]): Thread[] {
  const threads = new Map<string, Thread>();
  const threadOf = (id: string) => {
    const thread = threads.get(id) ?? { id, comment: null, replies: [] };
    threads.set(id, thread);
    return thread;
  };
  for (const comment of comments) {
    if (comment.parent_id) threadOf(comment.parent_id).replies.push(comment);
    else threadOf(comment.id).comment = comment;
  }
  return [...threads.values()];
}

/** The comments on one feeling, their replies, and the forms to add to them. */
export default function Comments({
  feelingId,
  open,
  onCount,
}: {
  feelingId: string;
  open: boolean;
  onCount?: (count: number) => void;
}) {
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const path = `feelings/${feelingId}/comments`;

  const load = useCallback(
    () =>
      api<{ comments: Comment[] }>(path).then(
        (data) => {
          setComments(data.comments);
          setLoadError("");
        },
        (cause) => setLoadError(messageOf(cause)),
      ),
    [path],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const send = async (content: string, replyTo?: string) => {
    const { comment } = await api<{ comment: Comment }>(path, "POST", { content, reply_to: replyTo });
    const next = [...(comments ?? []), comment];
    setComments(next);
    onCount?.(next.length);
    setReplyingTo(null);
  };

  const update = (id: string, state: LikeState) =>
    setComments((all) => all && all.map((c) => (c.id === id ? { ...c, ...state } : c)));

  const item = (comment: Comment) => (
    <>
      <p className="leading-relaxed break-words whitespace-pre-wrap">{comment.content}</p>
      <div className="flex flex-wrap items-center gap-x-1 text-sm text-soft">
        <TimeAgo iso={comment.created_at} />
        <LikeButton type="comment" item={comment} onChange={(state) => update(comment.id, state)} />
        {open && (
          <button
            type="button"
            aria-expanded={replyingTo === comment.id}
            onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
            className="min-h-10 px-2 hover:text-ink"
          >
            Reply
          </button>
        )}
        <ReportButton type="comment" id={comment.id} />
      </div>
      {replyingTo === comment.id && (
        <CommentForm label="Write a reply" button="Reply" autoFocus onSend={(text) => send(text, comment.id)} />
      )}
    </>
  );

  return (
    <section aria-label="Comments">
      <h2 className="text-xl font-medium">Comments</h2>

      {loadError ? (
        <p role="alert" className="mt-3 text-soft">
          {loadError}{" "}
          <button type="button" onClick={load} className="link text-ink">
            Try again
          </button>
        </p>
      ) : !comments ? (
        <p role="status" className="mt-3 text-soft">
          Loading…
        </p>
      ) : comments.length === 0 ? (
        open && <p className="mt-3 text-soft">No comments yet.</p>
      ) : (
        <ul>
          {toThreads(comments).map(({ id, comment, replies }) => (
            <li key={id} className={BRANCH}>
              {comment ? item(comment) : <p className="text-soft">This comment was removed.</p>}
              {replies.length > 0 && (
                <ul>
                  {replies.map((reply) => (
                    <li key={reply.id} className={BRANCH}>
                      {item(reply)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}

      {open ? (
        <div className="mt-5">
          <CommentForm label="Write a comment" button="Comment" onSend={(text) => send(text)} />
        </div>
      ) : (
        <p className="mt-3 text-soft">The writer only wanted to be heard, so replies are off.</p>
      )}
    </section>
  );
}

function CommentForm({
  label,
  button,
  autoFocus,
  onSend,
}: {
  label: string;
  button: string;
  autoFocus?: boolean;
  onSend: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      await onSend(text);
      setText("");
    } catch (cause) {
      setError(messageOf(cause));
    }
    setSending(false);
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        aria-label={label}
        placeholder={label}
        autoFocus={autoFocus}
        rows={2}
        maxLength={MAX_COMMENT}
        className="field"
      />
      {mentionsCrisis(text) && <CareNote />}
      {error && (
        <p role="alert" className="text-sm text-felt">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between">
        <span className="text-sm text-soft tabular-nums">{text && `${MAX_COMMENT - text.length} left`}</span>
        <button type="submit" disabled={!text.trim() || sending} className="btn btn-primary">
          {sending ? "Sending…" : button}
        </button>
      </div>
    </form>
  );
}
