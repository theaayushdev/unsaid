"use client";

import { useState } from "react";

/** The token sits after "#", which browsers never send to a server. */
export const privatePath = (id: string, token: string) => `/mine#${id}.${token}`;

export default function PrivateLink({ id, token }: { id: string; token: string }) {
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${privatePath(id, token)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      window.prompt("Copy your private link:", link);
    }
  };

  return (
    <div className="rounded-2xl border border-line bg-wash px-5 py-4">
      <p className="font-medium">Keep your private link</p>
      <p className="mt-1 text-soft">
        It’s the only way to come back to this, read the replies or take it down. We can’t recover it, and anyone who has it can do the same.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={copy} className="btn btn-primary">{copied ? "Copied" : "Copy private link"}</button>
        <a href={privatePath(id, token)} className="btn">Open it</a>
      </div>
    </div>
  );
}
