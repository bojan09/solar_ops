// Shown instantly while a company page renders on the server (the sidebar and navigation stay in place), so a tap
// never feels ignored. Shapes follow the overview: header, a row of tiles, two panels.
export default function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">…</span>
      <div className="space-y-3"><div className="skel h-4 w-40" /><div className="skel h-9 w-72 max-w-full" /></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skel h-32 rounded-2xl" style={{ animationDelay: `${i * 80}ms` }} />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]"><div className="skel h-72 rounded-2xl" /><div className="skel h-72 rounded-2xl" /></div>
    </div>
  );
}
