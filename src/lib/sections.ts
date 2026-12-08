/** The text under a "## Heading" line, up to the next "## " heading. */
export function sectionText(body: string, heading: string): string {
  const range = findSection(body, heading);
  if (!range) return "";
  return body.slice(range.start, range.end).trim();
}

/** Replace a section's text, or append the section when the body has none. */
export function replaceSection(body: string, heading: string, text: string): string {
  const range = findSection(body, heading);
  const clean = text.trim();
  if (!range) {
    return `${body.trimEnd()}\n\n## ${heading}\n\n${clean}\n`;
  }
  return `${body.slice(0, range.start)}\n${clean}\n\n${body.slice(range.end).replace(/^\n+/, "")}`.trimEnd() + "\n";
}

export function headings(body: string): string[] {
  return [...body.matchAll(/^##\s+(.+?)\s*$/gm)].map((m) => m[1]!);
}

function findSection(body: string, heading: string): { start: number; end: number } | null {
  const re = /^##\s+(.+?)\s*$/gm;
  let match: RegExpExecArray | null;
  while ((match = re.exec(body))) {
    if (match[1]!.toLowerCase() === heading.toLowerCase()) {
      const start = match.index + match[0].length;
      re.lastIndex = start;
      const next = re.exec(body);
      return { start, end: next ? next.index : body.length };
    }
  }
  return null;
}
