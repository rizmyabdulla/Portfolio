"use client";

/* eslint-disable @next/next/no-img-element -- article images come from any host and have no known size */
import { useCallback, useEffect, useRef } from "react";

type Props = { src?: string; alt?: string; title?: string };

const emojiHost = /^https:\/\/(?:cdn\d*\.)?emoji\.gg\/emojis\//i;
const localEmoji = /^\/emojis\/([\w-]+)\.gif$/;

export function MarkdownImage({ src, alt = "", title }: Props) {
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const emoji = /^:[\w+-]+:$/.test(alt) || emojiHost.test(src ?? "");
  const gif = /\.gif(?:[?#]|$)/i.test(src ?? "");
  // Bundled emoji ship a PNG still. Other GIFs have their first frame drawn to a canvas.
  const still = src?.match(localEmoji)?.[1];

  const freeze = useCallback(() => {
    const source = image.current;
    const target = canvas.current;
    if (!source?.complete || !source.naturalWidth || !target) return;
    target.width = source.naturalWidth;
    target.height = source.naturalHeight;
    target.getContext("2d")?.drawImage(source, 0, 0);
  }, []);

  // The image can finish loading before React attaches onLoad.
  useEffect(freeze, [freeze, src]);

  if (!src) return <>{alt}</>;
  if (!gif && !emoji) return <img src={src} alt={alt} title={title} />;
  const label = title ?? (emoji ? alt : undefined);

  return (
    <span className={emoji ? "animated-emoji post-emoji" : "post-gif"}>
      <img ref={image} className={gif ? "emoji-moving" : undefined} src={src} alt={alt} title={label} onLoad={still ? undefined : freeze} />
      {gif && (still
        ? <img className="emoji-still" src={`/emojis/${still}.png`} alt={alt} title={label} />
        : <canvas ref={canvas} className="emoji-still" width={0} height={0} role={alt ? "img" : undefined} aria-label={alt || undefined} title={label} />)}
    </span>
  );
}
