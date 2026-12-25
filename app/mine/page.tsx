import type { Metadata } from "next";
import Link from "next/link";
import Mine from "@/components/Mine";

export const metadata: Metadata = {
  title: "Your words",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function MinePage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/" className="font-serif text-2xl font-medium">Unsaid</Link>
      <Mine />
    </main>
  );
}
