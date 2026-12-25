"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);

  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="font-serif text-3xl font-medium">We can’t reach this right now</h1>
      <p className="mt-3 text-soft">Please try again in a little while.</p>
      <button type="button" onClick={reset} className="btn mt-6">Try again</button>
    </main>
  );
}
