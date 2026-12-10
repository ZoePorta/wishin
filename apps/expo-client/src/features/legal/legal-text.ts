/**
 * A block of a legal document body, ready to render.
 */
export type LegalBlock =
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] };

const LIST_ITEM = /^-\s+/;

/**
 * Parses the plain-text body of a legal section, as stored in the translations.
 *
 * The format is deliberately tiny so translators can edit it: blocks are separated by blank
 * lines, lines starting with `- ` are list items, and any other consecutive lines form one
 * paragraph.
 *
 * @param body - The translated section body.
 * @returns {LegalBlock[]} The paragraphs and lists, in order.
 */
export function parseLegalBody(body: string): LegalBlock[] {
  const blocks: LegalBlock[] = [];

  for (const chunk of body.split(/\n\s*\n/)) {
    let paragraph: string[] = [];
    let list: string[] = [];

    const flushParagraph = () => {
      if (paragraph.length) {
        blocks.push({ type: "paragraph", text: paragraph.join(" ") });
        paragraph = [];
      }
    };
    const flushList = () => {
      if (list.length) {
        blocks.push({ type: "list", items: list });
        list = [];
      }
    };

    for (const rawLine of chunk.split("\n")) {
      const line = rawLine.trim();
      if (!line) continue;
      if (LIST_ITEM.test(line)) {
        flushParagraph();
        list.push(line.replace(LIST_ITEM, ""));
      } else {
        flushList();
        paragraph.push(line);
      }
    }
    flushParagraph();
    flushList();
  }

  return blocks;
}
