"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, messageOf } from "@/lib/client";
import type { AdminAction, AdminItem, AdminView } from "@/lib/types";

const VIEWS: [AdminView, string][] = [
  ["reported", "Reported"],
  ["hidden", "Hidden"],
  ["posts", "Posts"],
  ["comments", "Comments"],
];

export function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("admin/session", "POST", { password });
      router.refresh();
    } catch (cause) {
      setError(messageOf(cause));
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="mx-auto mt-20 max-w-sm space-y-4">
      <h1 className="font-serif text-3xl font-medium">Admin</h1>
      <label className="block">
        <span className="mb-1 block text-sm text-soft">Password</span>
        <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="field" />
      </label>
      {error && <p role="alert" className="text-felt">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary">Sign in</button>
    </form>
  );
}

export default function AdminPanel() {
  const router = useRouter();
  const [view, setView] = useState<AdminView>("reported");
  const [items, setItems] = useState<AdminItem[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async (target: AdminView) => {
    const data = await api<{ items: AdminItem[] }>(`admin/items?view=${target}`);
    return data.items;
  }, []);

  useEffect(() => {
    let current = true;
    load(view).then(
      (list) => current && setItems(list),
      (cause) => current && setError(messageOf(cause)),
    );
    return () => {
      current = false;
    };
  }, [view, load]);

  const act = async (item: AdminItem, action: AdminAction) => {
    if (action === "delete" && !confirm("Delete this for good?")) return;
    setError("");
    try {
      await api("admin/items", "POST", { type: item.type, id: item.id, action });
      setItems(await load(view));
    } catch (cause) {
      setError(messageOf(cause));
    }
  };

  const signOut = async () => {
    try {
      await api("admin/session", "DELETE");
      router.refresh();
    } catch (cause) {
      setError(messageOf(cause));
    }
  };

  return (
    <>
      <header className="flex items-center justify-between">
        <h1 className="font-serif text-3xl font-medium">Admin</h1>
        <button type="button" onClick={signOut} className="btn">Sign out</button>
      </header>

      <div role="group" aria-label="View" className="mt-6 flex flex-wrap gap-2">
        {VIEWS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => {
              if (id === view) return;
              setItems(null);
              setError("");
              setView(id);
            }}
            className={`btn ${view === id ? "btn-primary" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mt-6 text-felt">{error}</p>}
      {!items && !error && <p className="mt-8 text-soft">Loading…</p>}
      {items?.length === 0 && <p className="mt-8 text-soft">Nothing here.</p>}

      <ul className="mt-6 divide-y divide-line">
        {items?.map((item) => (
          <li key={item.id} className="py-5">
            <p className="text-sm text-soft">
              {[
                item.type === "feeling" ? "Post" : "Comment",
                new Date(item.created_at).toLocaleString(),
                new Date(item.created_at) > new Date() && "Sealed until then",
                item.hidden && "Hidden",
                item.reviewed && "Approved",
              ].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-2 leading-relaxed break-words whitespace-pre-wrap">{item.content}</p>
            {item.reasons.length > 0 && (
              <p className="mt-2 text-sm text-felt">
                {item.reasons.length} {item.reasons.length === 1 ? "report" : "reports"}: {[...new Set(item.reasons)].join(", ")}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              {(item.hidden || !item.reviewed) && <button type="button" onClick={() => act(item, "approve")} className="btn">Approve</button>}
              {!item.hidden && <button type="button" onClick={() => act(item, "hide")} className="btn">Hide</button>}
              <button type="button" onClick={() => act(item, "delete")} className="btn text-felt">Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
