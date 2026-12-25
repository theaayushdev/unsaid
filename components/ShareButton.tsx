"use client";

import { useEffect, useRef, useState } from "react";
import type { Feeling } from "@/lib/types";
import Dialog from "./Dialog";

const WIDTH = 1080;
const HEIGHT = 1920; // the size of a phone story
const MARGIN = 110;
const THEMES = {
  Paper: { back: "#fcfbf9", ink: "#1c1917", soft: "#57534e" },
  Ink: { back: "#1c1917", ink: "#f5f3ef", soft: "#b3ada8" },
} as const;
type Theme = keyof typeof THEMES;

/** Splits text into lines that fit, breaking inside a word only when it is wider than a line. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const fits = (value: string) => ctx.measureText(value).width <= width;
  const letters = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const longer = line ? `${line} ${word}` : word;
      if (fits(longer)) {
        line = longer;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const { segment } of letters.segment(word)) {
        if (line && !fits(line + segment)) {
          lines.push(line);
          line = "";
        }
        line += segment;
      }
    }
    lines.push(line);
  }
  return lines;
}

async function draw(canvas: HTMLCanvasElement, feeling: Feeling, theme: Theme) {
  const styles = getComputedStyle(document.documentElement);
  const serif = `${styles.getPropertyValue("--font-playfair")}, Georgia, serif`;
  const sans = `${styles.getPropertyValue("--font-geist")}, system-ui, sans-serif`;
  // Backup fonts that aren't installed reject here. The ones that did load are enough.
  await Promise.allSettled([
    document.fonts.load(`400 60px ${serif}`),
    document.fonts.load(`700 60px ${serif}`),
    document.fonts.load(`400 40px ${sans}`),
  ]);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const colors = THEMES[theme];
  const width = WIDTH - MARGIN * 2;
  const top = feeling.recipient ? 400 : 300;
  const space = HEIGHT - 340 - top;

  ctx.fillStyle = colors.back;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textBaseline = "top";

  // The largest size at which everything fits.
  let size = 92;
  let lines: string[] = [];
  for (; size >= 26; size -= 3) {
    ctx.font = `400 ${size}px ${serif}`;
    lines = wrap(ctx, feeling.content, width);
    if (lines.length * size * 1.45 <= space) break;
  }
  const start = top + Math.max(0, (space - lines.length * size * 1.45) / 2);

  ctx.fillStyle = colors.ink;
  lines.forEach((line, index) => ctx.fillText(line, MARGIN, start + index * size * 1.45));

  if (feeling.recipient) {
    ctx.fillStyle = colors.soft;
    ctx.font = `400 46px ${sans}`;
    wrap(ctx, `To ${feeling.recipient}`, width).slice(0, 2)
      .forEach((line, index) => ctx.fillText(line, MARGIN, start - 150 + index * 60));
  }

  ctx.fillStyle = colors.ink;
  ctx.font = `700 64px ${serif}`;
  ctx.fillText("Unsaid", MARGIN, HEIGHT - 270);
  ctx.fillStyle = colors.soft;
  ctx.font = `400 34px ${sans}`;
  ctx.fillText(location.host, MARGIN, HEIGHT - 180);
}

export default function ShareButton({ feeling }: { feeling: Feeling }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="min-h-10 px-2 text-sm text-soft hover:text-ink">
        Share
      </button>
      {open && <SharePanel feeling={feeling} onClose={() => setOpen(false)} />}
    </>
  );
}

function SharePanel({ feeling, onClose }: { feeling: Feeling; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [theme, setTheme] = useState<Theme>("Paper");
  const [notice, setNotice] = useState("");
  const link = `${location.origin}/f/${feeling.id}`;

  useEffect(() => {
    if (canvas.current) void draw(canvas.current, feeling, theme);
  }, [feeling, theme]);

  const toFile = () =>
    new Promise<File | null>((resolve) =>
      canvas.current?.toBlob((blob) => resolve(blob && new File([blob], "unsaid.png", { type: "image/png" }))),
    );

  const save = async () => {
    const file = await toFile();
    if (!file) return setNotice("This browser couldn’t make the image.");
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setNotice("Image saved.");
  };

  const share = async () => {
    const file = await toFile();
    if (!file) return setNotice("This browser couldn’t make the image.");
    if (!navigator.canShare?.({ files: [file] })) return save();
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await save();
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setNotice("Link copied.");
    } catch {
      window.prompt("Copy this link:", link);
    }
  };

  return (
    <Dialog label="Share" onClose={onClose} className="max-w-md">
      <div className="max-h-[90dvh] space-y-4 overflow-y-auto p-6">
        <canvas
          ref={canvas}
          width={WIDTH}
          height={HEIGHT}
          role="img"
          aria-label="Preview of the image"
          className="mx-auto h-[52dvh] w-auto rounded-lg border border-line"
        />
        <div role="group" aria-label="Image colour" className="flex justify-center gap-2">
          {(Object.keys(THEMES) as Theme[]).map((name) => (
            <button key={name} type="button" aria-pressed={theme === name} onClick={() => setTheme(name)} className={`btn ${theme === name ? "btn-primary" : ""}`}>
              {name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-2 border-t border-line pt-4">
          <button type="button" onClick={share} className="btn btn-primary">Share image</button>
          <button type="button" onClick={save} className="btn">Save image</button>
          <button type="button" onClick={copy} className="btn">Copy link</button>
          <button type="button" onClick={onClose} className="btn">Close</button>
        </div>
        <p role="status" className="text-center text-sm text-soft empty:hidden">{notice}</p>
      </div>
    </Dialog>
  );
}
