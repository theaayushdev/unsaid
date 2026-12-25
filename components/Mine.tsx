"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { api, messageOf } from "@/lib/client";
import type { OwnFeeling } from "@/lib/types";
import Comments from "./Comments";
import { FeelingText } from "./FeelingDialog";
import ShareButton from "./ShareButton";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export default function Mine() {
  const hash = useSyncExternalStore(subscribe, () => location.hash.slice(1), () => null);
  if (hash === null) return <p className="mt-10 text-soft">Opening…</p>;
  const [id = "", token = ""] = hash.split(".");
  return <OwnPost key={hash} id={id} token={token} />;
}

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { dateStyle: "long" });

function OwnPost({ id, token }: { id: string; token: string }) {
  const [own, setOwn] = useState<OwnFeeling | null>(null);
  const [error, setError] = useState("");
  const [deleted, setDeleted] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    api<OwnFeeling>("mine", "POST", { id, token }).then(
      (data) => current && setOwn(data),
      (cause) => current && setError(messageOf(cause)),
    );
    return () => {
      current = false;
    };
  }, [id, token]);

  if (deleted) return <p role="status" className="mt-10 text-lg">It’s gone. Nobody can read it any more.</p>;
  if (!own) {
    return error ? (
      <p role="alert" className="mt-10 text-soft">{error}</p>
    ) : (
      <p role="status" className="mt-10 text-soft">Opening…</p>
    );
  }

  const { feeling, state } = own;

  const act = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (cause) {
      setError(messageOf(cause));
    }
    setBusy(false);
  };

  const toggleReplies = () =>
    act(async () => {
      const allow_replies = !feeling.allow_replies;
      await api(`feelings/${id}`, "PATCH", { token, allow_replies });
      setOwn({ ...own, feeling: { ...feeling, allow_replies } });
    });

  const remove = () => {
    if (!confirm("Take this back? It will be deleted for everyone.")) return;
    void act(async () => {
      await api(`feelings/${id}`, "DELETE", { token });
      setDeleted(true);
    });
  };

  return (
    <article className="mt-10 space-y-6">
      <p className="text-soft">
        {state === "sealed" && `Sealed. It opens to everyone on ${longDate(feeling.created_at)}.`}
        {state === "hidden" && "Hidden from everyone while a report is reviewed."}
        {state === "public" &&
          `Released on ${longDate(feeling.created_at)}. Felt by ${feeling.like_count} ${feeling.like_count === 1 ? "person" : "people"}.`}
      </p>
      <FeelingText feeling={feeling} />
      {error && <p role="alert" className="text-felt">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={toggleReplies} disabled={busy} className="btn">
          {feeling.allow_replies ? "Turn replies off" : "Turn replies on"}
        </button>
        <button type="button" onClick={remove} disabled={busy} className="btn text-felt">Take it back</button>
        {state === "public" && <ShareButton feeling={feeling} />}
      </div>
      {state === "public" && (
        <>
          <hr className="border-line" />
          <Comments feelingId={feeling.id} open={feeling.allow_replies} />
        </>
      )}
    </article>
  );
}
