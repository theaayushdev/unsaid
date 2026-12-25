/** Shown when someone's words suggest they may be in crisis. Never blocks them. */
export default function CareNote() {
  return (
    <aside role="status" className="rounded-2xl border border-line bg-wash px-5 py-4 leading-relaxed">
      <p className="font-medium">This sounds really heavy. You don’t have to hold it alone.</p>
      <p className="mt-1 text-soft">
        In Nepal, call <a className="link text-ink" href="tel:1166">1166</a>. Elsewhere,{" "}
        <a className="link text-ink" href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">
          find a free helpline
        </a>
        . If you are in danger now, call your local emergency number. You can still write here.
      </p>
    </aside>
  );
}
