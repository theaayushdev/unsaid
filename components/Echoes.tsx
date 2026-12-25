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
export default function Echoes({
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
    <section aria-label="Echoes">
      <h2 className="font-serif text-xl font-medium">Echoes</h2>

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
        open && <p className="mt-3 text-soft">No one has answered yet. A kind word goes a long way.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {comments.map((comment) => (
            <li key={comment.id} className="py-4">
              <p className="leading-relaxed break-words whitespace-pre-wrap">{comment.content}</p>
              <div className="mt-1 -mb-2 flex items-center text-sm text-soft">
                <span className="mr-auto">
                  <TimeAgo iso={comment.created_at} />
                </span>
                <ReportButton type="comment" id={comment.id} />
                <LikeButton
                  type="comment"
                  item={comment}
                  onChange={(state) =>
                    setComments((all) => all && all.map((c) => (c.id === comment.id ? { ...c, ...state } : c)))
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {!open && <p className="mt-3 text-soft">The writer only wanted to be heard, so replies are off.</p>}
      {open && (
        <form onSubmit={submit} className="mt-5 space-y-3">
          <label htmlFor={`echo-${feelingId}`} className="sr-only">
            Your reply
          </label>
          <textarea
            id={`echo-${feelingId}`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Whisper back a kind word…"
            rows={3}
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
            <span className="text-sm text-soft tabular-nums">
              {text.length} / {MAX_COMMENT}
            </span>
            <button type="submit" disabled={!text.trim() || sending} className="btn btn-primary">
              {sending ? "Sending…" : "Reply"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
