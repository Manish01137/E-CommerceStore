import { Fragment, type ReactNode } from "react";

/**
 * A small Markdown renderer for blog posts — just the subset the admin
 * editor's toolbar produces:
 *
 *   ## Heading / ### Subheading
 *   **bold**, *italic*, [link](https://…)
 *   - bullet list / 1. numbered list
 *   > quote
 *   ![alt text](/image.jpg)          (on its own line)
 *
 * It builds React elements directly and never uses dangerouslySetInnerHTML,
 * so any raw HTML typed into a post is shown as text, not executed. Link and
 * image URLs are limited to http(s), site-relative paths, mailto: and tel:.
 *
 * No hooks, so it renders in both server components (the article page) and
 * client components (the admin preview).
 */

function safeHref(url: string): string | null {
  const u = url.trim();
  if (/^(https?:\/\/|mailto:|tel:)/i.test(u)) return u;
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  if (u.startsWith("#")) return u;
  return null;
}

function safeSrc(url: string): string | null {
  const u = url.trim();
  if (/^https?:\/\//i.test(u)) return u;
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  return null;
}

const INLINE = /(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(\[([^\]]+)\]\(([^)\s]+)\))/g;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(INLINE)) {
    const start = m.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    const key = `${keyPrefix}-${i++}`;
    if (m[1]) {
      out.push(<strong key={key}>{renderInline(m[2], key)}</strong>);
    } else if (m[3]) {
      out.push(<em key={key}>{renderInline(m[4], key)}</em>);
    } else if (m[5]) {
      const href = safeHref(m[7]);
      if (!href) {
        out.push(m[6]);
      } else {
        const external = /^https?:\/\//i.test(href);
        out.push(
          <a
            key={key}
            href={href}
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {m[6]}
          </a>
        );
      }
    }
    last = start + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

type Block =
  | { type: "h2" | "h3" | "p" | "quote"; text: string }
  | { type: "ul" | "ol"; items: string[] }
  | { type: "img"; alt: string; src: string };

function parse(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  let quote: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;

  const flush = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
    if (quote.length) blocks.push({ type: "quote", text: quote.join(" ") });
    if (list) blocks.push(list);
    para = [];
    quote = [];
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      flush();
      blocks.push({ type: heading[1].length <= 2 ? "h2" : "h3", text: heading[2] });
      continue;
    }

    const img = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (img) {
      flush();
      blocks.push({ type: "img", alt: img[1], src: img[2] });
      continue;
    }

    const bullet = line.match(/^[-*]\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      const type = bullet ? "ul" : "ol";
      const item = (bullet ?? numbered)![1];
      if (para.length || quote.length || (list && list.type !== type)) flush();
      if (!list) list = { type, items: [] };
      list.items.push(item);
      continue;
    }

    if (line.startsWith(">")) {
      if (para.length || list) flush();
      quote.push(line.replace(/^>\s?/, ""));
      continue;
    }

    if (quote.length || list) flush();
    para.push(line);
  }
  flush();
  return blocks;
}

export default function Markdown({ source, className }: { source: string; className?: string }) {
  const blocks = parse(source);
  return (
    <div className={`blog-prose ${className ?? ""}`}>
      {blocks.map((b, i) => {
        const k = `b${i}`;
        switch (b.type) {
          case "h2":
            return <h2 key={k}>{renderInline(b.text, k)}</h2>;
          case "h3":
            return <h3 key={k}>{renderInline(b.text, k)}</h3>;
          case "quote":
            return <blockquote key={k}>{renderInline(b.text, k)}</blockquote>;
          case "ul":
          case "ol": {
            const List = b.type;
            return (
              <List key={k}>
                {b.items.map((item, j) => (
                  <li key={j}>{renderInline(item, `${k}-${j}`)}</li>
                ))}
              </List>
            );
          }
          case "img": {
            const src = safeSrc(b.src);
            if (!src) return <Fragment key={k} />;
            return (
              <figure key={k}>
                {/* Body images can be any size or host, so a plain img keeps
                    their natural aspect ratio without a width/height. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={b.alt} loading="lazy" />
                {b.alt && <figcaption>{b.alt}</figcaption>}
              </figure>
            );
          }
          default:
            return <p key={k}>{renderInline(b.text, k)}</p>;
        }
      })}
    </div>
  );
}
