import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SingleFeeling from "@/components/SingleFeeling";
import { getFeeling } from "@/lib/feelings";

type Props = { params: Promise<{ id: string }> };

// Posts can be shared by link, but are kept out of search engines.
export const metadata: Metadata = { title: "Something unsaid", robots: { index: false } };

export default async function FeelingPage({ params }: Props) {
  const feeling = await getFeeling((await params).id);
  if (!feeling) notFound();

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/" className="font-serif text-2xl font-medium">Unsaid</Link>
      <SingleFeeling feeling={feeling} />
    </main>
  );
}
