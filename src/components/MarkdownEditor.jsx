import { useRef, useState } from 'react';
import { Heading2, Heading3, Italic, Link, List, ListOrdered, Quote, Redo2, Undo2 } from 'lucide-react';
import { inputClass } from './ui/FormField';
import { cn } from '../utils/helpers';

/*
 * Text editor with a formatting toolbar. It stores Markdown (what the API accepts) but nobody needs to
 * know the symbols: the buttons and shortcuts (Ctrl+B, Ctrl+I, Ctrl+K) add them. Preview shows the result.
 * Edits go through the browser's own insertText, so Ctrl+Z / the Undo button work as normal.
 */

/** Tiny, safe Markdown preview: headings, bold, italics, bullet and numbered lists, quotes, links. No HTML is injected. */
export function MarkdownPreview({ text }) {
  const inline = (s, key) =>
    s.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\((?:https:\/\/|mailto:)[^)\s]+\))/g).map((part, i) => {
      const k = `${key}-${i}`;
      if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={k} className="font-semibold text-ink">{part.slice(2, -2)}</strong>;
      if (/^\*[^*]+\*$/.test(part)) return <em key={k}>{part.slice(1, -1)}</em>;
      const m = part.match(/^\[([^\]]+)\]\(((?:https:\/\/|mailto:)[^)\s]+)\)$/);
      if (m) return <a key={k} href={m[2]} target="_blank" rel="noreferrer noopener" className="text-navy underline">{m[1]}</a>;
      return part;
    });
  const blocks = (text || '').split(/\n{2,}/).filter((b) => b.trim());
  if (!blocks.length) return <p className="text-sm text-ink-4">Nothing to preview yet.</p>;
  return (
    <div className="space-y-3 text-sm leading-relaxed text-ink-2">
      {blocks.map((b, i) => {
        const lines = b.split('\n');
        if (/^###\s/.test(b)) return <h4 key={i} className="text-base font-semibold text-ink">{inline(b.replace(/^###\s/, ''), i)}</h4>;
        if (/^#{1,2}\s/.test(b)) return <h3 key={i} className="font-display text-lg font-semibold text-ink">{inline(b.replace(/^#{1,2}\s/, ''), i)}</h3>;
        if (lines.every((l) => /^\s*[-*]\s/.test(l)))
          return <ul key={i} className="list-disc space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*]\s/, ''), `${i}-${j}`)}</li>)}</ul>;
        if (lines.every((l) => /^\s*\d+\.\s/.test(l)))
          return <ol key={i} className="list-decimal space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*\d+\.\s/, ''), `${i}-${j}`)}</li>)}</ol>;
        if (lines.every((l) => /^>\s?/.test(l)))
          return (
            <blockquote key={i} className="border-l-4 border-gold/60 pl-3 text-ink-3 italic">
              {lines.map((l, j) => <span key={j}>{inline(l.replace(/^>\s?/, ''), `${i}-${j}`)}{j < lines.length - 1 && <br />}</span>)}
            </blockquote>
          );
        return <p key={i}>{lines.map((l, j) => <span key={j}>{inline(l, `${i}-${j}`)}{j < lines.length - 1 && <br />}</span>)}</p>;
      })}
    </div>
  );
}

function ToolButton({ label, shortcut, onClick, children }) {
  return (
    <button
      type="button"
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-label={label}
      // Keep the text selection: don't let the button take focus from the text box.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-ink-2 transition hover:bg-surface hover:text-ink"
    >
      {children}
    </button>
  );
}

const Divider = () => <span className="mx-1 h-5 w-px bg-line-strong" aria-hidden="true" />;

/**
 * value / onChange(text): Markdown. label, required, error, hint, rows as usual for a form field.
 */
export default function MarkdownEditor({ id = 'f-bodyMd', label, required, value, onChange, error, rows = 14, placeholder }) {
  const ref = useRef(null);
  const [mode, setMode] = useState('write'); // write | preview

  /** Replace characters [start, end) with `text`, keeping the browser's undo history, then select [selStart, selEnd). */
  const replace = (start, end, text, selStart, selEnd) => {
    const ta = ref.current;
    ta.focus();
    ta.setSelectionRange(start, end);
    // insertText keeps Ctrl+Z working; fall back to setting the value directly if a browser refuses.
    const ok = document.execCommand?.('insertText', false, text);
    if (!ok) onChange(ta.value.slice(0, start) + text + ta.value.slice(end));
    requestAnimationFrame(() => ta.setSelectionRange(selStart, selEnd));
  };

  /** Bold / italic: wrap the selection (or a placeholder word) in markers; clicking again removes them. */
  const wrap = (marker, sample) => {
    const ta = ref.current;
    const { selectionStart: s, selectionEnd: e, value: v } = ta;
    const selected = v.slice(s, e);
    const m = marker.length;
    if (selected.startsWith(marker) && selected.endsWith(marker) && selected.length >= m * 2) {
      const inner = selected.slice(m, -m);
      return replace(s, e, inner, s, s + inner.length);
    }
    if (v.slice(s - m, s) === marker && v.slice(e, e + m) === marker) return replace(s - m, e + m, selected, s - m, e - m);
    const inner = selected || sample;
    return replace(s, e, `${marker}${inner}${marker}`, s + m, s + m + inner.length);
  };

  /** Headings, lists, quotes: add (or remove) a prefix on every selected line. */
  const prefixLines = (makePrefix, test) => {
    const ta = ref.current;
    const { selectionStart: s, selectionEnd: e, value: v } = ta;
    const from = v.lastIndexOf('\n', s - 1) + 1;
    const toNl = v.indexOf('\n', e);
    const to = toNl === -1 ? v.length : toNl;
    const lines = v.slice(from, to).split('\n');
    const allHave = lines.every((l) => test.test(l));
    const out = lines
      .map((l, i) => {
        const bare = l.replace(/^(#{1,3}\s|[-*]\s|\d+\.\s|>\s?)/, '');
        return allHave ? bare : `${makePrefix(i)}${bare}`;
      })
      .join('\n');
    // A list or heading reads best as its own paragraph: add a blank line before it if needed.
    const needGap = !allHave && from > 1 && v.slice(from - 2, from) !== '\n\n';
    const text = needGap ? `\n${out}` : out;
    replace(from, to, text, from + (needGap ? 1 : 0), from + text.length);
  };

  const link = () => {
    const ta = ref.current;
    const { selectionStart: s, selectionEnd: e, value: v } = ta;
    const label = v.slice(s, e) || 'link text';
    const text = `[${label}](https://)`;
    // Select the address part so the admin can paste the link straight away.
    replace(s, e, text, s + label.length + 3, s + text.length - 1);
  };

  const actions = {
    h2: () => prefixLines(() => '## ', /^##\s/),
    h3: () => prefixLines(() => '### ', /^###\s/),
    bold: () => wrap('**', 'bold text'),
    italic: () => wrap('*', 'italic text'),
    bullets: () => prefixLines(() => '- ', /^[-*]\s/),
    numbers: () => prefixLines((i) => `${i + 1}. `, /^\d+\.\s/),
    quote: () => prefixLines(() => '> ', /^>\s?/),
    link,
  };

  const onKeyDown = (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    const map = { b: 'bold', i: 'italic', k: 'link' };
    if (map[key]) {
      e.preventDefault();
      actions[map[key]]();
    }
  };

  const command = (name) => {
    ref.current?.focus();
    document.execCommand?.(name);
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium text-ink-2">
          {label}
          {required && <span className="ml-0.5 text-oxblood">*</span>}
        </label>
        <div className="inline-flex rounded-lg bg-surface-sunk p-0.5 text-xs" role="tablist">
          {[
            ['write', 'Write'],
            ['preview', 'Preview'],
          ].map(([m, text]) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn('rounded-md px-2.5 py-1 font-medium', mode === m ? 'bg-surface text-navy shadow-card' : 'text-ink-3')}
            >
              {text}
            </button>
          ))}
        </div>
      </div>

      {mode === 'write' ? (
        <div className={cn('overflow-hidden rounded-lg border bg-surface transition focus-within:border-navy focus-within:ring-2 focus-within:ring-navy/15', error ? 'border-oxblood/60' : 'border-line-strong')}>
          <div className="flex flex-wrap items-center gap-0.5 border-b border-line bg-surface-sunk/60 px-1.5 py-1" role="toolbar" aria-label="Formatting">
            <ToolButton label="Heading" onClick={actions.h2}><Heading2 className="h-4 w-4" /></ToolButton>
            <ToolButton label="Small heading" onClick={actions.h3}><Heading3 className="h-4 w-4" /></ToolButton>
            <Divider />
            <ToolButton label="Bold" shortcut="Ctrl+B" onClick={actions.bold}><span className="text-sm font-bold">B</span></ToolButton>
            <ToolButton label="Italic" shortcut="Ctrl+I" onClick={actions.italic}><Italic className="h-4 w-4" /></ToolButton>
            <Divider />
            <ToolButton label="Bullet points" onClick={actions.bullets}><List className="h-4 w-4" /></ToolButton>
            <ToolButton label="Numbered list" onClick={actions.numbers}><ListOrdered className="h-4 w-4" /></ToolButton>
            <ToolButton label="Quote" onClick={actions.quote}><Quote className="h-4 w-4" /></ToolButton>
            <ToolButton label="Link" shortcut="Ctrl+K" onClick={actions.link}><Link className="h-4 w-4" /></ToolButton>
            <span className="ml-auto flex items-center gap-0.5">
              <ToolButton label="Undo" shortcut="Ctrl+Z" onClick={() => command('undo')}><Undo2 className="h-4 w-4" /></ToolButton>
              <ToolButton label="Redo" shortcut="Ctrl+Y" onClick={() => command('redo')}><Redo2 className="h-4 w-4" /></ToolButton>
            </span>
          </div>
          <textarea
            ref={ref}
            id={id}
            rows={rows}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            aria-invalid={Boolean(error)}
            className={cn(inputClass, 'block resize-y rounded-none border-0 font-mono text-[13px] leading-6 focus:ring-0')}
          />
        </div>
      ) : (
        <div className="min-h-72 rounded-lg border border-line-strong p-4">
          <MarkdownPreview text={value} />
        </div>
      )}

      {error ? (
        <p className="mt-1 text-xs text-oxblood">{error}</p>
      ) : (
        <p className="mt-1 text-xs text-ink-3">
          Select some text and use the buttons above to format it. Leave an empty line between paragraphs. Use <span className="font-medium">Preview</span> to see how it will look.
        </p>
      )}
    </div>
  );
}
