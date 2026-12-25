"use client";

import { useState, useSyncExternalStore } from "react";
import { api, messageOf } from "@/lib/client";
import { mentionsCrisis } from "@/lib/safety";
import { MAX_FEELING, MOODS, type Feeling } from "@/lib/types";
import CareNote from "./CareNote";

const DRAFT_KEY = "unsaid_draft";
const DRAFT_EVENT = "unsaid-draft";

function readDraft(): string | null {
  try {
    return localStorage.getItem(DRAFT_KEY);
  } catch {
    return null; // storage is blocked in this browser
  }
}

function writeDraft(text: string | null): boolean {
  try {
    if (text === null) localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, text);
    window.dispatchEvent(new Event(DRAFT_EVENT));
    return true;
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(DRAFT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(DRAFT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export default function Composer({ onRelease }: { onRelease: (feeling: Feeling, token: string) => void }) {
  const [text, setText] = useState("");
  const [mood, setMood] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showCare, setShowCare] = useState(false);
  const draft = useSyncExternalStore(subscribe, readDraft, () => null);

  const remaining = MAX_FEELING - text.length;
  const empty = !text.trim();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (empty || remaining < 0 || sending) return;
    setSending(true);
    setError("");
    setNotice("");
    try {
      const data = await api<{ feeling: Feeling; token: string }>("feelings", "POST", { content: text, mood });
      setShowCare(mentionsCrisis(text));
      if (draft !== null && draft.trim() === text.trim()) writeDraft(null);
      setText("");
      setMood(null);
      setNotice("Released. You can take it back until you close this tab.");
      onRelease(data.feeling, data.token);
    } catch (cause) {
      setError(messageOf(cause));
    }
    setSending(false);
  };

  const saveDraft = () => {
    setError("");
    if (writeDraft(text)) {
      setText("");
      setNotice("Draft saved on this device only.");
    } else {
      setError("This browser won’t let us save a draft.");
    }
  };

  return (
    <form onSubmit={submit} aria-label="Share what you are feeling" className="mx-auto max-w-2xl space-y-4">
      <label htmlFor="feeling" className="sr-only">What is on your heart?</label>
      <textarea
        id="feeling"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setNotice("");
        }}
        placeholder="If you whispered the truth into an empty room, what would you say?"
        rows={6}
        aria-describedby="space-left"
        className="field"
      />

      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="mb-2 text-sm text-soft">Mood (optional)</legend>
        {MOODS.map((tag) => (
          <button
            key={tag}
            type="button"
            aria-pressed={mood === tag}
            onClick={() => setMood(mood === tag ? null : tag)}
            className={`btn ${mood === tag ? "btn-primary" : ""}`}
          >
            {tag}
          </button>
        ))}
      </fieldset>

      {(showCare || mentionsCrisis(text)) && <CareNote />}
      {error && <p role="alert" className="text-felt">{error}</p>}
      <p role="status" className="text-soft empty:hidden">{notice}</p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p id="space-left" className={`text-sm tabular-nums ${remaining < 0 ? "text-felt" : "text-soft"}`}>
          {remaining < 0 ? `${-remaining} characters too long` : `${remaining} characters left`}
        </p>
        <div className="flex gap-2">
          {empty && draft ? (
            <>
              <button type="button" onClick={() => writeDraft(null)} className="btn">Discard draft</button>
              <button type="button" onClick={() => setText(draft)} className="btn">Resume draft</button>
            </>
          ) : (
            <button type="button" onClick={saveDraft} disabled={empty} className="btn">Save draft</button>
          )}
          <button type="submit" disabled={empty || remaining < 0 || sending} className="btn btn-primary px-6">
            {sending ? "Releasing…" : "Release"}
          </button>
        </div>
      </div>
    </form>
  );
}
