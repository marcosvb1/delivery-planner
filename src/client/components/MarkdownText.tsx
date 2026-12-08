import type { ReactNode } from "react";

/** Headings, list items and paragraphs of a brief's Markdown, as text. */
export function MarkdownText({ body }: { body: string }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={blocks.length} className="list-disc space-y-1 pl-5">
          {list.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const line of body.split("\n")) {
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    const item = /^\s*[-*]\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push(
        <h3 key={blocks.length} className="pt-2 text-base font-semibold">
          {heading[2]}
        </h3>,
      );
    } else if (item) {
      list.push(item[1]!);
    } else if (line.trim()) {
      flush();
      blocks.push(
        <p key={blocks.length} className="whitespace-pre-wrap">
          {line}
        </p>,
      );
    } else {
      flush();
    }
  }
  flush();
  return <div className="space-y-2 text-sm leading-relaxed">{blocks}</div>;
}
