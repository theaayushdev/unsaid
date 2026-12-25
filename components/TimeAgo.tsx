const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function describe(iso: string): string {
  const age = Date.now() - new Date(iso).getTime();
  if (age > 30 * 86_400_000) {
    return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  }
  for (const [unit, size] of UNITS) {
    if (age >= size) return relative.format(-Math.floor(age / size), unit);
  }
  return "a moment ago";
}

export default function TimeAgo({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} className="whitespace-nowrap" suppressHydrationWarning>
      {describe(iso)}
    </time>
  );
}
