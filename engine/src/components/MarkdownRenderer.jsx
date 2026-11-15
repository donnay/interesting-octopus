import React from 'react';

/**
 * Lightweight, safe Markdown renderer for Character Dossier & Backstories.
 * Supports:
 * - Headings: # H1, ## H2, ### H3
 * - Bold: **text** or __text__
 * - Italic: *text* or _text_
 * - Strikethrough: ~~text~~
 * - Inline code: `code`
 * - Blockquotes: > quote
 * - Unordered lists: - item or * item
 * - Ordered lists: 1. item
 * - Links: [label](url) (safely rendered with rel="noreferrer" target="_blank")
 * - Horizontal rules: --- or ***
 * - Paragraphs with natural line breaks
 */
export function MarkdownRenderer({ content, className = '' }) {
  if (!content || typeof content !== 'string') {
    return null;
  }

  // Parse lines into blocks
  const lines = content.split('\n');
  const blocks = [];
  let currentList = null; // { type: 'ul' | 'ol', items: [] }
  let currentQuote = null; // string[]
  let currentParagraph = [];

  const flushParagraph = () => {
    if (currentParagraph.length > 0) {
      blocks.push({
        type: 'p',
        text: currentParagraph.join('\n')
      });
      currentParagraph = [];
    }
  };

  const flushList = () => {
    if (currentList) {
      blocks.push(currentList);
      currentList = null;
    }
  };

  const flushQuote = () => {
    if (currentQuote) {
      blocks.push({
        type: 'blockquote',
        text: currentQuote.join('\n')
      });
      currentQuote = null;
    }
  };

  const flushAll = () => {
    flushParagraph();
    flushList();
    flushQuote();
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Empty line -> separates blocks
    if (trimmed === '') {
      flushAll();
      continue;
    }

    // Horizontal Rule (--- or ***)
    if (/^(\-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushAll();
      blocks.push({ type: 'hr' });
      continue;
    }

    // Headings: # H1, ## H2, ### H3, #### H4
    const headingMatch = rawLine.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      flushAll();
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2]
      });
      continue;
    }

    // Blockquote: > text
    const quoteMatch = rawLine.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      flushParagraph();
      flushList();
      if (!currentQuote) currentQuote = [];
      currentQuote.push(quoteMatch[1]);
      continue;
    } else {
      flushQuote();
    }

    // Unordered list: - item or * item
    const ulMatch = rawLine.match(/^[\*\-]\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      if (!currentList || currentList.type !== 'ul') {
        flushList();
        currentList = { type: 'ul', items: [] };
      }
      currentList.items.push(ulMatch[1]);
      continue;
    }

    // Ordered list: 1. item
    const olMatch = rawLine.match(/^(\d+)\.\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      if (!currentList || currentList.type !== 'ol') {
        flushList();
        currentList = { type: 'ol', items: [] };
      }
      currentList.items.push(olMatch[2]);
      continue;
    }

    // If we're here, it's regular paragraph text
    flushList();
    currentParagraph.push(rawLine);
  }

  flushAll();

  // Render inline formatting safely
  const renderInline = (text) => {
    if (!text) return null;

    // Tokenize text into spans: code, bold, italic, strikethrough, links
    // Regex matches inline code `code`, bold **text**, italic *text*, links [label](url), strike ~~text~~
    const regex = /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*]+\*|_[^_]+_|\[[^\]]+\]\([^\)]+\))/g;
    const parts = text.split(regex);

    return parts.map((part, idx) => {
      if (!part) return null;

      // Inline code
      if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
        return (
          <code
            key={idx}
            className="px-1.5 py-0.5 rounded bg-cyan-950/70 border border-cyan-800/60 font-mono text-[11px] text-cyan-300"
          >
            {part.slice(1, -1)}
          </code>
        );
      }

      // Bold (**text** or __text__)
      if (
        (part.startsWith('**') && part.endsWith('**') && part.length >= 4) ||
        (part.startsWith('__') && part.endsWith('__') && part.length >= 4)
      ) {
        return (
          <strong key={idx} className="font-bold text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }

      // Strikethrough (~~text~~)
      if (part.startsWith('~~') && part.endsWith('~~') && part.length >= 4) {
        return (
          <del key={idx} className="line-through text-slate-500">
            {part.slice(2, -2)}
          </del>
        );
      }

      // Italic (*text* or _text_)
      if (
        (part.startsWith('*') && part.endsWith('*') && part.length >= 2) ||
        (part.startsWith('_') && part.endsWith('_') && part.length >= 2)
      ) {
        return (
          <em key={idx} className="italic text-slate-200">
            {part.slice(1, -1)}
          </em>
        );
      }

      // Link [label](url)
      const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const [, label, url] = linkMatch;
        // Basic protocol validation to avoid javascript: links
        const safeUrl = /^(https?:\/\/|\/|mailto:)/i.test(url) ? url : `https://${url}`;
        return (
          <a
            key={idx}
            href={safeUrl}
            target="_blank"
            rel="noreferrer"
            className="text-cyan-400 hover:text-cyan-300 underline decoration-cyan-500/50 hover:decoration-cyan-300 transition"
          >
            {label}
          </a>
        );
      }

      // Plain text (handles multiline line breaks with <br />)
      const subLines = part.split('\n');
      if (subLines.length === 1) return part;

      return subLines.map((line, lIdx) => (
        <React.Fragment key={`${idx}-${lIdx}`}>
          {line}
          {lIdx < subLines.length - 1 && <br />}
        </React.Fragment>
      ));
    });
  };

  return (
    <div className={`space-y-3 font-sans text-sm text-slate-300 leading-relaxed ${className}`}>
      {blocks.map((block, idx) => {
        if (block.type === 'hr') {
          return <hr key={idx} className="border-slate-800 my-4" />;
        }

        if (block.type === 'heading') {
          if (block.level === 1) {
            return (
              <h1 key={idx} className="text-xl font-bold font-['Orbitron'] text-white border-b border-slate-800 pb-1.5 mt-3">
                {renderInline(block.text)}
              </h1>
            );
          }
          if (block.level === 2) {
            return (
              <h2 key={idx} className="text-lg font-bold font-['Orbitron'] text-cyan-300 mt-2.5">
                {renderInline(block.text)}
              </h2>
            );
          }
          if (block.level === 3) {
            return (
              <h3 key={idx} className="text-sm font-semibold font-mono text-cyan-400 uppercase tracking-wider mt-2">
                {renderInline(block.text)}
              </h3>
            );
          }
          return (
            <h4 key={idx} className="text-xs font-semibold font-mono text-slate-300 uppercase mt-1.5">
              {renderInline(block.text)}
            </h4>
          );
        }

        if (block.type === 'blockquote') {
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-cyan-500/70 pl-3.5 py-1 text-slate-400 italic bg-cyan-950/20 rounded-r-lg my-2"
            >
              {renderInline(block.text)}
            </blockquote>
          );
        }

        if (block.type === 'ul') {
          return (
            <ul key={idx} className="list-disc list-inside space-y-1 text-slate-300 pl-1 my-2">
              {block.items.map((item, iIdx) => (
                <li key={iIdx} className="leading-snug">
                  {renderInline(item)}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol key={idx} className="list-decimal list-inside space-y-1 text-slate-300 pl-1 my-2 font-mono text-xs">
              {block.items.map((item, iIdx) => (
                <li key={iIdx} className="font-sans text-sm leading-snug">
                  {renderInline(item)}
                </li>
              ))}
            </ol>
          );
        }

        // Paragraph
        return (
          <p key={idx} className="whitespace-pre-wrap leading-relaxed">
            {renderInline(block.text)}
          </p>
        );
      })}
    </div>
  );
}
