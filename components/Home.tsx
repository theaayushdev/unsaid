"use client";

import { useEffect, useRef, useState } from "react";
import { api, messageOf } from "@/lib/client";
import { MOODS, type FeedPage, type Feeling } from "@/lib/types";
import Composer from "./Composer";
import FeelingCard from "./FeelingCard";
import FeelingDialog from "./FeelingDialog";

const POLL_MS = 60_000;

const feedPath = (mood: string | null, cursor?: string | null) => {
  const params = new URLSearchParams();
  if (mood) params.set("mood", mood);
  if (cursor) params.set("cursor", cursor);
  return `feelings?${params}`;
};

const withoutRepeats = (feelings: Feeling[]) => [...new Map(feelings.map((f) => [f.id, f])).values()];

export default function Home({ initial }: { initial: FeedPage | null }) {
  const [feelings, setFeelings] = useState<Feeling[]>(initial?.feelings ?? []);
  const [next, setNext] = useState(initial?.next ?? null);
  const [failed, setFailed] = useState(!initial);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [mood, setMood] = useState<string | null>(null);
  const [fresh, setFresh] = useState<Feeling[]>([]);
  const [quiet, setQuiet] = useState(false);
  const [open, setOpen] = useState<{ feeling: Feeling; random: boolean } | null>(null);
  // Kept in memory only, so a shared computer never shows who wrote what.
  const [tokens, setTokens] = useState<Record<string, string>>({});
  const request = useRef(0);

  const load = async (nextMood: string | null, cursor: string | null = null) => {
    const current = ++request.current;
    setLoading(true);
    setError("");
    try {
      const page = await api<FeedPage>(feedPath(nextMood, cursor));
      if (current !== request.current) return; // a newer request replaced this one
      setFeelings((all) => (cursor ? withoutRepeats([...all, ...page.feelings]) : page.feelings));
      setNext(page.next);
      setFailed(false);
      if (!cursor) setFresh([]);
    } catch (cause) {
      if (current !== request.current) return;
      setError(messageOf(cause));
      if (!cursor) {
        setFeelings([]);
        setNext(null);
        setFailed(true);
      }
    }
    setLoading(false);
  };

  // Looks for new posts while the page is visible, and offers them without moving the feed.
  useEffect(() => {
    if (quiet || failed) return;
    let cancelled = false;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const page = await api<FeedPage>(feedPath(mood)).catch(() => null);
      if (!page || cancelled) return;
      const newest = feelings[0]?.created_at ?? "";
      const known = new Set(feelings.map((f) => f.id));
      setFresh(page.feelings.filter((f) => f.created_at > newest && !known.has(f.id)));
    }, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [feelings, mood, quiet, failed]);

  const update = (id: string, changes: Partial<Feeling>) => {
    setFeelings((all) => all.map((f) => (f.id === id ? { ...f, ...changes } : f)));
    setOpen((now) => (now?.feeling.id === id ? { ...now, feeling: { ...now.feeling, ...changes } } : now));
  };

  const readRandom = async () => {
    setError("");
    try {
      const { feeling } = await api<{ feeling: Feeling | null }>("feelings/random");
      if (feeling) setOpen({ feeling, random: true });
      else setError("There is nothing to read yet.");
    } catch (cause) {
      setError(messageOf(cause));
    }
  };

  const takeBack = async (id: string) => {
    if (!confirm("Take this back? It will be deleted for everyone.")) return;
    setError("");
    try {
      await api(`feelings/${id}`, "DELETE", { token: tokens[id] });
      setFeelings((all) => all.filter((f) => f.id !== id));
    } catch (cause) {
      setError(messageOf(cause));
    }
  };

  const chooseMood = (value: string | null) => {
    if (value === mood) return;
    setMood(value);
    void load(value);
  };

  return (
    <main className="mx-auto max-w-6xl px-4">
      <header className="pt-12 pb-10 text-center sm:pt-20">
        <h1 className="font-serif text-6xl font-bold tracking-tighter sm:text-8xl">Unsaid</h1>
        <p className="mt-4 text-lg text-soft">Write what you never said. No names. No judgments.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" aria-pressed={quiet} onClick={() => setQuiet(!quiet)} className={`btn ${quiet ? "btn-primary" : ""}`}>
            Quiet mode
          </button>
          <button type="button" onClick={readRandom} className="btn">Read one quietly</button>
        </div>
      </header>

      <Composer
        onRelease={(feeling, token) => {
          setTokens((all) => ({ ...all, [feeling.id]: token }));
          setFeelings((all) => withoutRepeats([feeling, ...all]));
          setFailed(false);
        }}
      />

      {error && <p role="alert" className="mt-8 text-center text-felt">{error}</p>}

      {!quiet && (
        <section aria-label="Recently released feelings" className="mt-20">
          <h2 className="text-center font-serif text-3xl font-bold tracking-tight sm:text-4xl">Unsaid, now spoken</h2>
          <p className="mx-auto mt-3 max-w-md text-center text-soft">
            Quiet confessions from people you will never meet, but somehow know.
          </p>

          <div role="group" aria-label="Filter by mood" className="mt-6 mb-8 flex flex-wrap justify-center gap-2">
            {[null, ...MOODS].map((tag) => (
              <button
                key={tag ?? "all"}
                type="button"
                aria-pressed={mood === tag}
                onClick={() => chooseMood(tag)}
                className={`btn ${mood === tag ? "btn-primary" : ""}`}
              >
                {tag ?? "All"}
              </button>
            ))}
          </div>

          {fresh.length > 0 && (
            <div className="mb-6 text-center">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setFeelings((all) => withoutRepeats([...fresh, ...all]));
                  setFresh([]);
                }}
              >
                Show {fresh.length} new
              </button>
            </div>
          )}

          {failed ? (
            <div className="py-12 text-center">
              <p className="text-soft">We can’t reach what others have shared right now.</p>
              <button type="button" onClick={() => load(mood)} disabled={loading} className="btn mt-4">
                {loading ? "Trying…" : "Try again"}
              </button>
            </div>
          ) : feelings.length === 0 ? (
            <p className="py-12 text-center text-soft">
              {loading ? "Gathering what others have been holding in…" : "Nothing here yet. There is room for your first unsaid thing."}
            </p>
          ) : (
            <div aria-busy={loading} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {feelings.map((feeling) => (
                <FeelingCard
                  key={feeling.id}
                  feeling={feeling}
                  onOpen={() => setOpen({ feeling, random: false })}
                  onUpdate={(changes) => update(feeling.id, changes)}
                  onTakeBack={tokens[feeling.id] ? () => takeBack(feeling.id) : undefined}
                />
              ))}
            </div>
          )}

          {next && !failed && (
            <div className="mt-10 text-center">
              <button type="button" onClick={() => load(mood, next)} disabled={loading} className="btn px-6">
                {loading ? "Loading…" : "Read more"}
              </button>
            </div>
          )}
        </section>
      )}

      {open && (
        <FeelingDialog
          feeling={open.feeling}
          onClose={() => setOpen(null)}
          onUpdate={(changes) => update(open.feeling.id, changes)}
          onAnother={open.random ? readRandom : undefined}
        />
      )}
    </main>
  );
}
