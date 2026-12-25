"use client";

import { useState, useSyncExternalStore } from "react";
import { api, messageOf } from "@/lib/client";
import { mentionsCrisis } from "@/lib/safety";
import { MAX_FEELING, MAX_RECIPIENT, MAX_SEAL_YEARS, MOODS, type Feeling } from "@/lib/types";
import CareNote from "./CareNote";
import PrivateLink from "./PrivateLink";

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

type Released = { feeling: Feeling; token: string; sealed: boolean };

/** A day in the visitor's own time zone, as the date field expects it. */
function dayFromNow(days: number): string {
  const day = new Date();
  day.setDate(day.getDate() + days);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
}

export default function Composer({ onRelease }: { onRelease: (feeling: Feeling, token: string) => void }) {
  const [text, setText] = useState("");
  const [mood, setMood] = useState<string | null>(null);
  const [recipient, setRecipient] = useState("");
  const [allowReplies, setAllowReplies] = useState(true);
  const [later, setLater] = useState(false);
  const [openOn, setOpenOn] = useState("");
  const [showOptions, setShowOptions] = useState(false);
  const [released, setReleased] = useState<Released | null>(null);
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
    setReleased(null);
    setSending(true);
    setError("");
    setNotice("");
    try {
      const data = await api<Released>("feelings", "POST", {
        content: text,
        mood,
        recipient,
        allow_replies: allowReplies,
        open_at: later ? new Date(`${openOn}T00:00`).toISOString() : null,
      });
      setShowCare(mentionsCrisis(text));
      if (draft !== null && draft.trim() === text.trim()) writeDraft(null);
      setText("");
      setMood(null);
      setRecipient("");
      setAllowReplies(true);
      setLater(false);
      setOpenOn("");
      setShowOptions(false);
      setReleased(data);
      if (data.sealed) {
        const day = new Date(data.feeling.created_at).toLocaleDateString("en-US", { dateStyle: "long" });
        setNotice(`Sealed. It will open to everyone on ${day}.`);
      } else {
        setNotice("Released.");
        onRelease(data.feeling, data.token);
      }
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

  // Choices stay visible in words while the options are closed.
  const chosen = [mood, !allowReplies && "no replies", later && "sealed"].filter(Boolean).join(", ");

  return (
    <form onSubmit={submit} aria-label="Share what you are feeling" className="mx-auto max-w-2xl space-y-3">
      <div className="rounded-2xl border border-line bg-card focus-within:border-ink">
        <div className="flex items-center gap-1.5 px-5 pt-2 text-base">
          <label htmlFor="recipient" className="text-soft">
            To
          </label>
          <input
            id="recipient"
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
            maxLength={MAX_RECIPIENT}
            autoComplete="off"
            placeholder="someone"
            className="min-h-10 w-full bg-transparent placeholder:text-soft focus:outline-none"
          />
        </div>
        <label htmlFor="feeling" className="sr-only">
          What is on your heart?
        </label>
        <textarea
          id="feeling"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setNotice("");
          }}
          placeholder="If you whispered the truth into an empty room, what would you say?"
          rows={5}
          aria-describedby="space-left"
          className="block w-full resize-none bg-transparent px-5 pt-1 pb-4 font-serif text-xl leading-relaxed placeholder:text-soft focus:outline-none"
        />
      </div>

      <div className="flex items-center gap-4 text-sm">
        <button
          type="button"
          aria-expanded={showOptions}
          aria-controls="options"
          onClick={() => setShowOptions(!showOptions)}
          className="min-h-10 text-left text-soft hover:text-ink"
        >
          Options{chosen && !showOptions && `: ${chosen}`}
        </button>
        <span className="ml-auto" />
        {!empty && (
          <>
            <span id="space-left" className={`tabular-nums ${remaining < 0 ? "text-felt" : "text-soft"}`}>
              {remaining}
              <span className="sr-only"> characters left</span>
            </span>
            <button type="button" onClick={saveDraft} className="min-h-10 text-soft hover:text-ink">
              Save draft
            </button>
          </>
        )}
        {empty && draft && (
          <>
            <button type="button" onClick={() => writeDraft(null)} className="min-h-10 text-soft hover:text-ink">
              Discard draft
            </button>
            <button type="button" onClick={() => setText(draft)} className="min-h-10 text-soft hover:text-ink">
              Resume draft
            </button>
          </>
        )}
        <button type="submit" disabled={empty || remaining < 0 || sending} className="btn btn-primary px-6">
          {sending ? "One moment…" : later ? "Seal" : "Release"}
        </button>
      </div>

      <div id="options" hidden={!showOptions} className="space-y-1 rounded-2xl bg-wash px-5 py-3 text-sm">
        <div role="group" aria-label="Mood" className="flex flex-wrap items-center gap-x-5">
          <span className="text-soft">Mood</span>
          {MOODS.map((tag) => (
            <button
              key={tag}
              type="button"
              aria-pressed={mood === tag}
              onClick={() => setMood(mood === tag ? null : tag)}
              className="tab"
            >
              {tag}
            </button>
          ))}
        </div>
        <label className="flex min-h-10 items-center gap-2">
          <input
            type="checkbox"
            checked={allowReplies}
            onChange={(event) => setAllowReplies(event.target.checked)}
            className="size-4 accent-ink"
          />
          Let people reply
        </label>
        <div className="flex flex-wrap items-center gap-x-4">
          <label className="flex min-h-10 items-center gap-2">
            <input
              type="checkbox"
              checked={later}
              onChange={(event) => {
                setLater(event.target.checked);
                // A closed panel could hide a date that still needs filling in.
                setOpenOn(event.target.checked ? dayFromNow(365) : "");
              }}
              className="size-4 accent-ink"
            />
            Seal it until a later day
          </label>
          {later && (
            <input
              type="date"
              required
              aria-label="Open on"
              value={openOn}
              min={dayFromNow(1)}
              max={dayFromNow(MAX_SEAL_YEARS * 365)}
              onChange={(event) => {
                if (event.target.value) setOpenOn(event.target.value);
              }}
              className="min-h-10 rounded-full border border-line bg-card px-4"
            />
          )}
        </div>
      </div>

      {(showCare || mentionsCrisis(text)) && <CareNote />}
      {error && (
        <p role="alert" className="text-felt">
          {error}
        </p>
      )}
      <p role="status" className="text-soft empty:hidden">
        {notice}
      </p>
      {released && <PrivateLink key={released.feeling.id} id={released.feeling.id} token={released.token} />}
    </form>
  );
}
