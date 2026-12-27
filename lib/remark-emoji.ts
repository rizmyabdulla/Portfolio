import { isEmojiName } from "./emojis";

type Node = { type: string; value?: string; url?: string; alt?: string; children?: Node[] };

// Turns :name: shortcodes from lib/emojis.ts into images. Only text nodes are touched, so code stays literal.
function replace(node: Node) {
  if (!node.children) return;
  node.children = node.children.flatMap(child => {
    if (child.type !== "text") {
      replace(child);
      return [child];
    }
    const parts: Node[] = [];
    let rest = 0;
    const value = child.value ?? "";
    for (const match of value.matchAll(/:([\w+-]+):/g)) {
      const name = match[1];
      if (!isEmojiName(name)) continue;
      if (match.index > rest) parts.push({ type: "text", value: value.slice(rest, match.index) });
      parts.push({ type: "image", url: `/emojis/${name}.gif`, alt: match[0] });
      rest = match.index + match[0].length;
    }
    if (!parts.length) return [child];
    if (rest < value.length) parts.push({ type: "text", value: value.slice(rest) });
    return parts;
  });
}

export function remarkEmoji() {
  return (tree: Node) => replace(tree);
}
