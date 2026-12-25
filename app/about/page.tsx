import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy and rules",
  description: "What Unsaid stores, what it never stores, and how to keep it kind.",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-serif text-2xl font-bold">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-soft [&_strong]:font-medium [&_strong]:text-ink">
        {children}
      </div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/" className="font-serif text-2xl font-bold">Unsaid</Link>
      <h1 className="mt-10 font-serif text-4xl font-bold tracking-tight">Privacy and rules</h1>

      <Section title="What is public">
        <p>Everything you release, and every reply, can be read by anyone. Leave out anything that could identify you or someone else.</p>
      </Section>

      <Section title="What we store">
        <p><strong>Your words</strong>, the mood you chose and the time. We don’t ask for a name, email or account, and we don’t record who wrote a post.</p>
        <p><strong>A random cookie</strong>, set the first time you mark something as felt. It lets you undo it and stops double counting.</p>
        <p><strong>A scrambled form of your network address</strong>, to limit spam. For posting it changes every day and is cleared after it expires. If you report something, one stays with the report until we review it.</p>
        <p>Drafts stay on your device. Our host, Vercel, handles the connection and gives us visit counts that don’t use cookies.</p>
      </Section>

      <Section title="Taking something back">
        <p>After you release something, you can take it back until you close that browser tab. After that we can’t tell which posts are yours, but you can use Report to ask for one to be looked at.</p>
      </Section>

      <Section title="Keep it kind">
        <p>No real names, contact details, links, threats, hate or explicit content. Posts reported by several people are hidden until they are reviewed.</p>
      </Section>

      <Section title="If things feel heavy">
        <p>Unsaid is not a crisis service, and nobody watches it around the clock. In Nepal, you can call the national suicide prevention helpline at <a className="link text-ink" href="tel:1166">1166</a>. Elsewhere, <a className="link text-ink" href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">findahelpline.com</a> lists free helplines by country. In immediate danger, call your local emergency number.</p>
      </Section>
    </main>
  );
}
