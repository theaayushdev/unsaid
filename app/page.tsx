"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabaseBrowser";
import LikeButton from "@/components/LikeButton";
import CommentButton from "@/components/CommentButton";
import { containsProfanity, canPost, recordPost, MAX_CONFESSIONS } from "@/lib/safety";

type MoodTag = "Unsaid" | "Missing" | "Letting go" | "Gratitude" | "Uncertain";

type Feeling = {
  id: string;
  content: string;
  created_at: string;
  mood?: MoodTag | string | null;
  felt: boolean; // whether *this* user has softly reacted
};

type DBFeeling = {
  id: string;
  content: string;
  created_at: string;
  mood: string | null;
};

const MAX_CHARACTERS = 800;

const MOOD_TAGS: MoodTag[] = [
  "Missing",
  "Letting go",
  "Gratitude",
  "Uncertain",
];

function timeAgo(date: Date): string {
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  if (minutes < 1) return "a moment ago";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={filled ? "h-4 w-4 fill-rose-500" : "h-4 w-4 fill-none"}
    >
      <path
        d="M12.1 5.21C11.24 4.34 10.09 3.9 8.94 3.9C6.5 3.9 4.5 5.9 4.5 8.34C4.5 12.04 8.4 14.88 11.37 17.39C11.58 17.57 11.79 17.74 12 17.9C12.21 17.74 12.42 17.57 12.63 17.39C15.6 14.88 19.5 12.04 19.5 8.34C19.5 5.9 17.5 3.9 15.06 3.9C13.91 3.9 12.76 4.34 11.9 5.21L12 5.31L12.1 5.21Z"
        className={
          filled
            ? "stroke-rose-500"
            : "stroke-neutral-400 group-hover:stroke-neutral-600"
        }
        strokeWidth={1.2}
      />
    </svg>
  );
}

export default function HomePage() {
  const [feelings, setFeelings] = useState<Feeling[]>([]);
  const [text, setText] = useState("");
  const [selectedMood, setSelectedMood] = useState<MoodTag | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [justReleasedId, setJustReleasedId] = useState<string | null>(null);
  const [isQuietMode, setIsQuietMode] = useState(false);
  const [isDraftMode, setIsDraftMode] = useState(false);
  const [savedDraft, setSavedDraft] = useState<string | null>(null);
  const [randomId, setRandomId] = useState<string | null>(null);
  const [isLoadingFeed, setIsLoadingFeed] = useState(true);
  const [hasReachedLimit, setHasReachedLimit] = useState(false);

  useEffect(() => {
    const { countReached } = canPost("confession");
    setHasReachedLimit(!!countReached);
  }, []);

  const remaining = MAX_CHARACTERS - text.length;
  const isOverLimit = remaining < 0;
  const isEmpty = text.trim().length === 0;

  const randomFeeling = useMemo(() => {
    if (!feelings.length || randomId == null) return null;
    return feelings.find((f) => f.id === randomId) ?? null;
  }, [feelings, randomId]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isEmpty || isOverLimit || isSubmitting) return;

    // Safety checks
    if (containsProfanity(text)) {
      alert("Please keep the words kind and safe. Some words used are not allowed.");
      return;
    }

    const { allowed, remainingSeconds, countReached } = canPost("confession");
    if (!allowed) {
      if (countReached) {
        alert(`You have reached the limit of ${MAX_CONFESSIONS} confessions. Thank you for sharing your thoughts.`);
      } else {
        alert(`Please wait ${remainingSeconds} seconds before releasing another thought.`);
      }
      return;
    }

    // Draft mode: keep it local, do not publish to feed
    if (isDraftMode) {
      setSavedDraft(text.trim());
      setText("");
      return;
    }

    setIsSubmitting(true);
    const payload = {
      content: text.trim(),
      mood: selectedMood,
    };

    try {
      const res = await fetch("/api/feelings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        // Keep text so they do not lose what they wrote
        setIsSubmitting(false);
        return;
      }

      const data = await res.json();
      const feelingFromApi = data.feeling as DBFeeling;

      const newFeeling: Feeling = {
        id: feelingFromApi.id,
        content: feelingFromApi.content,
        created_at: feelingFromApi.created_at,
        mood: feelingFromApi.mood ?? null,
        felt: false,
      };

      setFeelings((current) => {
        if (current.some((f) => f.id === newFeeling.id)) return current;
        return [newFeeling, ...current];
      });
      setJustReleasedId(newFeeling.id);
      setText("");
      setIsSubmitting(false);
      recordPost("confession");
      setHasReachedLimit(canPost("confession").countReached || false);
    } catch (error) {
      console.error("Network error while releasing", error);
      setIsSubmitting(false);
    }
  };

  const handleToggleFelt = (id: string) => {
    setFeelings((prev) =>
      prev.map((feeling) =>
        feeling.id === id ? { ...feeling, felt: !feeling.felt } : feeling
      )
    );
  };

  const handlePickRandomFeeling = () => {
    if (!feelings.length) return;
    const pool = feelings;
    const choice = pool[Math.floor(Math.random() * pool.length)];
    setRandomId(choice.id);
  };

  const handleResumeDraft = () => {
    if (!savedDraft) return;
    setText(savedDraft);
    setSavedDraft(null);
    setIsDraftMode(true);
  };

  useEffect(() => {
    let isMounted = true;

    const loadInitial = async () => {
      setIsLoadingFeed(true);
      const { data, error } = await supabaseBrowser
        .from("feelings")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      if (!isMounted) return;

      if (error) {
        console.error("Error loading feelings", error);
        setIsLoadingFeed(false);
        return;
      }

      const mapped: Feeling[] =
        (data as DBFeeling[] | null)?.map((row) => ({
          id: row.id,
          content: row.content,
          created_at: row.created_at,
          mood: (row.mood as string | null) ?? null,
          felt: false,
        })) ?? [];

      setFeelings(mapped);
      setIsLoadingFeed(false);
    };

    loadInitial();

    const channel = supabaseBrowser
      .channel("feelings-inserts")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "feelings",
        },
        (payload: { new: DBFeeling }) => {
          const row = payload.new;
          setFeelings((current: Feeling[]) => {
            if (current.some((f: Feeling) => f.id === row.id)) return current;
            const next: Feeling = {
              id: row.id as string,
              content: row.content as string,
              created_at: row.created_at as string,
              mood: (row.mood as string | null) ?? null,
              felt: false,
            };
            return [next, ...current].slice(0, 100);
          });
        },
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabaseBrowser.removeChannel(channel);
    };
  }, []);

  const timeAgoIso = (iso: string) => timeAgo(new Date(iso));
  const formatDateIso = (iso: string) => formatDate(new Date(iso));

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="flex min-h-screen items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-6xl">
          {/* Header */}
          <header className="mb-16 text-left sm:text-center mt-12">
            <h1 className="text-6xl sm:text-8xl font-serif font-bold tracking-tighter text-neutral-900">
              Unsaid
            </h1>
            <p className="mt-4 text-base sm:text-xl text-neutral-600 leading-relaxed max-w-xl sm:mx-auto">
              Write what you never said. No names. No judgments.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-start gap-3 sm:justify-center text-xs text-neutral-500">
              <button
                type="button"
                onClick={() => setIsQuietMode((prev) => !prev)}
                className={`rounded-full border px-3 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-50 ${isQuietMode
                  ? "border-neutral-400 bg-neutral-100 text-neutral-800"
                  : "border-neutral-200 bg-white hover:border-neutral-300 text-neutral-700"
                  }`}
              >
                {isQuietMode ? "Quiet mode on – only writing" : "Quiet mode"}
              </button>

              <button
                type="button"
                onClick={handlePickRandomFeeling}
                className="rounded-full border border-neutral-200 bg-white px-3 py-1 text-neutral-700 hover:border-neutral-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-50"
              >
                Read one quietly
              </button>
            </div>
          </header>

          {/* Writing area */}
          <section
            aria-label="Share what you are feeling"
            className="mb-16 max-w-3xl mx-auto"
          >
            <form
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              <div className="space-y-3">
                <label
                  htmlFor="feeling"
                  className="sr-only"
                >
                  What is on your heart?
                </label>
                <div className="rounded-2xl border border-neutral-300 bg-white focus-within:border-neutral-500 focus-within:bg-white/90 transition-colors">
                  <textarea
                    id="feeling"
                    name="feeling"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="If you whispered the truth into an empty room, what would you say?"
                    rows={6}
                    maxLength={MAX_CHARACTERS + 400}
                    className="block w-full resize-none rounded-2xl border-0 bg-transparent px-4 py-3.5 text-sm sm:text-base leading-relaxed text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-0"
                    aria-describedby="character-count"
                  />
                </div>

                {/* Mood tags */}
                <div className="flex flex-wrap gap-2 text-sm text-neutral-600">
                  <span className="mr-1 text-[13px] font-bold uppercase tracking-wider text-neutral-500">
                    Optional mood
                  </span>
                  {MOOD_TAGS.map((tag) => {
                    const active = selectedMood === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setSelectedMood((current) =>
                            current === tag ? undefined : tag
                          )
                        }
                        className={`rounded-full border px-3 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-50 ${active
                          ? "border-neutral-700 bg-neutral-900 text-neutral-50"
                          : "border-neutral-200 bg-white hover:border-neutral-300"
                          }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                <div className="space-y-1 text-sm sm:text-base text-neutral-600 font-medium leading-relaxed">
                  <p id="character-count">
                    {hasReachedLimit ? (
                      <span className="text-rose-600 font-semibold italic">
                        You have released {MAX_CONFESSIONS} confessions. Thank you for sharing your heart.
                      </span>
                    ) : remaining >= 0
                      ? `${remaining} characters of space left. Take only what you need.`
                      : `You have said enough. You can gently remove ${Math.abs(remaining) > 1
                        ? `${Math.abs(remaining)} characters`
                        : "a character"
                      }.`}
                  </p>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 rounded border-neutral-400 text-neutral-900 focus:ring-neutral-600"
                        checked={isDraftMode}
                        onChange={(e) => setIsDraftMode(e.target.checked)}
                      />
                      <span>Keep this as a quiet draft</span>
                    </label>
                    {savedDraft && (
                      <button
                        type="button"
                        onClick={handleResumeDraft}
                        className="underline underline-offset-2 text-neutral-600 hover:text-neutral-800"
                      >
                        Resume last draft
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isEmpty || isOverLimit || isSubmitting || hasReachedLimit}
                  className="inline-flex items-center justify-center rounded-full border border-neutral-900 bg-neutral-900 px-6 py-2.5 text-sm font-medium text-neutral-50 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-600 focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-50 disabled:cursor-not-allowed disabled:bg-neutral-300 hover:bg-neutral-800"
                >
                  {hasReachedLimit ? "Limit reached" : (
                    isDraftMode
                      ? isSubmitting
                        ? "Saving draft…"
                        : "Save quietly"
                      : isSubmitting
                        ? "Releasing…"
                        : "Release"
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* Random feeling viewer */}
          {randomFeeling && (
            <section
              aria-label="One feeling at a time"
              className="mb-12 max-w-xl mx-auto"
            >
              <div className="mb-3 text-xs uppercase tracking-wide text-neutral-500 text-center">
                One at a time
              </div>
              <article className="rounded-2xl border-2 border-neutral-900 bg-white px-6 py-6 text-sm leading-relaxed text-neutral-800 shadow-md">
                <header className="mb-4 flex items-center justify-between text-[11px] font-medium tracking-wide text-neutral-500">
                  <span className="uppercase">Unsaid</span>
                  {randomFeeling.mood && (
                    <span className="rounded-full border border-neutral-300 bg-neutral-50 px-2 py-0.5 text-[10px] text-neutral-700">
                      {randomFeeling.mood}
                    </span>
                  )}
                </header>
                <p className="whitespace-pre-wrap break-words text-base">
                  {randomFeeling.content}
                </p>
                <footer className="mt-4 flex items-center justify-between text-[11px] text-neutral-600 pt-4 border-t border-neutral-100">
                  <div className="flex flex-col">
                    <span>{timeAgoIso(randomFeeling.created_at)}</span>
                    <span>{formatDateIso(randomFeeling.created_at)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <LikeButton
                      feelingId={randomFeeling.id}
                      onDelete={() => {
                        setFeelings(prev => prev.filter(f => f.id !== randomFeeling.id));
                        setRandomId(null);
                      }}
                    />
                    <CommentButton feeling={randomFeeling} />
                  </div>
                </footer>
              </article>
            </section>
          )}

          {/* Quiet mode stops here */}
          {isQuietMode ? null : (
            <section aria-label="Recently released feelings" className="mt-20">
              <div className="mb-10 text-left sm:text-center">
                <h2 className="text-3xl sm:text-4xl font-serif font-bold tracking-tight text-neutral-900">
                  Unsaid, now spoken
                </h2>
                <p className="mt-3 text-base sm:text-lg text-neutral-600 max-w-lg sm:mx-auto">
                  Quiet confessions from people you will never meet, but somehow
                  know.
                </p>
              </div>

              {isLoadingFeed ? (
                <p className="text-base text-neutral-500 italic mt-8 font-serif">
                  Gathering what others have been holding in...
                </p>
              ) : feelings.length === 0 ? (
                <p className="text-lg text-neutral-600 leading-relaxed mt-10 text-center py-10 border border-dashed border-neutral-300 rounded-3xl">
                  When someone shares, it will appear here. For now, there is
                  room for your first unsaid thing.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {feelings.map((feeling, index) => {
                    const isJustReleased = justReleasedId === feeling.id;

                    let cardTone =
                      "border-neutral-200 bg-neutral-50 hover:border-neutral-900";
                    if (!isJustReleased) {
                      if (index % 3 === 1) {
                        cardTone =
                          "border-neutral-200 bg-slate-50 hover:border-neutral-900";
                      } else if (index % 3 === 2) {
                        cardTone =
                          "border-neutral-200 bg-stone-50 hover:border-neutral-900";
                      }
                    }

                    return (
                      <article
                        key={feeling.id}
                        className={`group flex min-h-[380px] flex-col justify-between rounded-2xl border-2 border-neutral-900 px-6 py-6 text-sm leading-relaxed text-neutral-800 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md ${isJustReleased
                          ? "bg-white"
                          : `${cardTone.split(' ')[1]}`
                          }`}
                        aria-label="Anonymous confession"
                      >
                        <div>
                          <header className="mb-4 flex items-center justify-between text-[11px] font-medium tracking-wide text-neutral-600 uppercase">
                            <span>Unsaid</span>
                            {feeling.mood && (
                              <span className="rounded-full border border-neutral-300 bg-white/80 px-2 py-0.5 text-[10px] text-neutral-700">
                                {feeling.mood}
                              </span>
                            )}
                          </header>
                          <p className="whitespace-pre-wrap break-words text-[15px] sm:text-[16px] leading-relaxed">
                            {feeling.content}
                          </p>
                        </div>

                        <footer className="mt-6 flex flex-col gap-4">
                          <div className="text-[11px] text-neutral-500 pt-4 border-t border-neutral-200/50">
                            <p className="uppercase tracking-wide font-medium">
                              {isJustReleased
                                ? "Just released"
                                : timeAgoIso(feeling.created_at)}
                            </p>
                            <p className="mt-0.5">
                              {formatDateIso(feeling.created_at)}
                            </p>
                          </div>

                          <div className="flex items-center justify-start gap-2">
                            <LikeButton
                              feelingId={feeling.id}
                              onDelete={() => setFeelings(prev => prev.filter(f => f.id !== feeling.id))}
                            />
                            <CommentButton feeling={feeling} />
                          </div>
                        </footer>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </main>
  );
}