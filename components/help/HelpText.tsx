// Renders help text (lib/help/content-*.ts) as React elements; no HTML is ever injected.
// Blocks are separated by blank lines: "## " heading, "- " list, "1. " steps, "> " tip, anything else a paragraph.
// Inline: **bold**.
import { Lightbulb } from 'lucide-react';

function inline(s: string) {
  return s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i} className="font-semibold text-ink">{part.slice(2, -2)}</strong> : part);
}

export function HelpText({ body }: { body: string }) {
  const blocks = body.trim().split(/\n\s*\n/);
  return (
    <div className="flex flex-col gap-4 text-base leading-relaxed text-ink-2">
      {blocks.map((b, i) => {
        const lines = b.split('\n').map((l) => l.trim()).filter(Boolean);
        if (lines[0].startsWith('## ')) {
          return (
            <div key={i} className="flex flex-col gap-3">
              <h2 className="mt-2 text-lg font-semibold text-ink">{lines[0].slice(3)}</h2>
              {lines.length > 1 && <HelpText body={lines.slice(1).join('\n')} />}
            </div>
          );
        }
        if (lines.every((l) => l.startsWith('- '))) {
          return <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-ink-3">{lines.map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}</ul>;
        }
        if (lines.every((l) => /^\d+\.\s/.test(l))) {
          return (
            <ol key={i} className="space-y-2">
              {lines.map((l, j) => (
                <li key={j} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink" aria-hidden>{j + 1}</span>
                  <span>{inline(l.replace(/^\d+\.\s/, ''))}</span>
                </li>
              ))}
            </ol>
          );
        }
        if (lines[0].startsWith('> ')) {
          return (
            <p key={i} className="flex gap-2.5 rounded-xl border border-line bg-surface-2 p-3.5 text-sm">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-sun-strong" aria-hidden />
              <span>{inline(lines.map((l) => l.replace(/^>\s?/, '')).join(' '))}</span>
            </p>
          );
        }
        return <p key={i}>{inline(lines.join(' '))}</p>;
      })}
    </div>
  );
}
