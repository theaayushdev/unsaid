import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="font-serif text-3xl font-medium">This is no longer here</h1>
      <p className="mt-3 text-soft">It may have been taken back by the person who wrote it.</p>
      <Link href="/" className="btn mt-6">Return home</Link>
    </main>
  );
}
