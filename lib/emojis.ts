export const emojis = {
  wave: { label: "A friendly wave", hint: ":wave: hello, internet!" },
  cool: { label: "A blob wearing sunglasses", hint: ":cool: a little personality" },
  typing: { label: "A cat typing", hint: ":typing: making things happen" },
  coffee: { label: "A character sipping coffee", hint: ":coffee: let's talk ideas" },
  giggle: { label: "A laughing character", hint: ":giggle: keep it fun" },
  cry: { label: "A crying character", hint: ":cry: a little dramatic" },
  sob: { label: "A sobbing blob", hint: ":sob: so many feelings" },
} as const;

export type EmojiName = keyof typeof emojis;

export const isEmojiName = (name: string): name is EmojiName => Object.hasOwn(emojis, name);
