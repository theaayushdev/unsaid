import type { Metadata, Viewport } from "next";
import { Geist, Playfair_Display } from "next/font/google";
import Link from "next/link";
import { connection } from "next/server";
import { Analytics } from "@vercel/analytics/next";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"] });

const title = "Unsaid | Anonymous Feelings";
const description = "Write what you never said. No names. No judgments.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: "%s | Unsaid" },
  description,
  openGraph: { title, description, siteName: "Unsaid", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcfbf9" },
    { media: "(prefers-color-scheme: dark)", color: "#12100f" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every page is rendered per request, so its scripts carry the security nonce.
  await connection();

  return (
    <html lang="en" className={`${geist.variable} ${playfair.variable}`}>
      <body className="flex min-h-dvh flex-col font-sans">
        <div className="flex-1">{children}</div>
        <footer className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-6 gap-y-2 px-4 py-10 text-sm text-soft">
          <Link className="link" href="/about">Privacy and rules</Link>
          <a className="link" href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">
            Need to talk to someone?
          </a>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
