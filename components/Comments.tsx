"use client";

import { useCallback, useEffect, useState } from "react";
import { api, messageOf } from "@/lib/client";
import { mentionsCrisis } from "@/lib/safety";
import { MAX_COMMENT, type Comment } from "@/lib/types";
import CareNote from "./CareNote";
import LikeButton from "./LikeButton";
import ReportButton from "./ReportButton";
import TimeAgo from "./TimeAgo";

/** The replies to one feeling, and the form to add one. */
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
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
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

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      const { comment } = await api<{ comment: Comment }>(path, "POST", { content: text });
      const next = [...(comments ?? []), comment];
      setComments(next);
      onCount?.(next.length);
      setText("");
    } catch (cause) {
      setError(messageOf(cause));
    }
    setSending(false);
  };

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
          Listening…
        </p>
      ) : comments.length === 0 ? (
        open && <p className="mt-3 text-soft">No comments yet.</p>
      ) : (
        <ul>
          {comments.map((comment) => (
            // Each comment hangs off one line that runs down from the heading.
            <li
              key={comment.id}
              className="relative pt-4 pl-9 before:absolute before:top-0 before:left-2 before:h-8 before:w-5 before:rounded-bl-xl before:border-b before:border-l before:border-soft/50 not-last:after:absolute not-last:after:top-5 not-last:after:bottom-0 not-last:after:left-2 not-last:after:border-l not-last:after:border-soft/50"
            >
              <p className="leading-relaxed break-words whitespace-pre-wrap">{comment.content}</p>
              <div className="flex items-center gap-1 text-sm text-soft">
                <TimeAgo iso={comment.created_at} />
                <LikeButton
                  type="comment"
                  item={comment}
                  onChange={(state) =>
                    setComments((all) => all && all.map((c) => (c.id === comment.id ? { ...c, ...state } : c)))
                  }
                />
                <ReportButton type="comment" id={comment.id} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {!open && <p className="mt-3 text-soft">The writer only wanted to be heard, so replies are off.</p>}
      {open && (
        <form onSubmit={submit} className="mt-5 space-y-3">
          <label htmlFor={`comment-${feelingId}`} className="sr-only">
            Your comment
          </label>
          <textarea
            id={`comment-${feelingId}`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Write a comment"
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
              {sending ? "Sending…" : "Comment"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
