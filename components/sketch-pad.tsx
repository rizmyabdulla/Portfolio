"use client";

import { memo, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Pencil, Trash2, Undo2, X } from "lucide-react";

type Point = [number, number];
type Stroke = { color: string; points: Point[] };

const colors = [
  { name: "Ink", value: "var(--ink)" },
  { name: "Blue", value: "#4b90c4" },
  { name: "Red", value: "#d4626c" },
];

// Curves through the midpoints so a fast stroke doesn't look jagged.
function toPath([first, ...rest]: Point[]) {
  if (!rest.length) return `M${first} l0.01 0`;
  let path = `M${first}`;
  let previous = first;
  for (const point of rest) {
    path += ` Q${previous} ${(previous[0] + point[0]) / 2},${(previous[1] + point[1]) / 2}`;
    previous = point;
  }
  return `${path} L${previous}`;
}

const Line = memo(function Line({ stroke }: { stroke: Stroke }) {
  return <path d={toPath(stroke.points)} style={{ stroke: stroke.color }} />;
});

// Double-clicking these keeps its normal meaning.
const keepDoubleClick = "a, button, input, textarea, select, label, summary, pre, code, [contenteditable]";
const allowed = (target: EventTarget | null) => target instanceof Element && !target.closest(keepDoubleClick);

function Pad() {
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState(colors[0].value);
  // The listeners below are attached once, so they read the current choices from refs.
  const armed = useRef(false);
  const ink = useRef(color);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const layer = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const observer = new ResizeObserver(() => setSize({ width: document.body.offsetWidth, height: Math.max(document.body.offsetHeight, window.innerHeight) }));
    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    armed.current = drawing;
    ink.current = color;
  }, [drawing, color]);

  // With the pencil button on, dragging draws. Without it:
  // Double-click to put the pencil down, move to draw, click to lift it. Holding the button or double-tapping and dragging works too.
  useEffect(() => {
    let start: { x: number; y: number } | null = null;
    let started = false;
    let hovering = false; // drawing with no button held
    let lifting = false; // the click that lifts the pencil shouldn't also follow a link
    let lastTouch = -Infinity;
    let lastTap = { time: 0, x: 0, y: 0 };

    // x is measured from the middle of the page, so drawings stay with the centred content on resize.
    const point = (x: number, y: number): Point => [Math.round(x - (layer.current?.clientWidth ?? 0) / 2), Math.round(y)];

    function begin(x: number, y: number) {
      start = { x, y };
      started = false;
      document.documentElement.classList.add("is-sketching");
    }

    function extend(x: number, y: number) {
      if (!start) return;
      const next = point(x, y);
      if (!started) {
        if (Math.hypot(x - start.x, y - start.y) < 4) return;
        started = true;
        const first = point(start.x, start.y);
        const stroke = { color: ink.current, points: [first, next] };
        setStrokes(current => [...current, stroke]);
      } else setStrokes(current => {
        const last = current.at(-1);
        return last ? [...current.slice(0, -1), { ...last, points: [...last.points, next] }] : current;
      });
    }

    function stop() {
      start = null;
      hovering = false;
      document.documentElement.classList.remove("is-sketching");
    }

    function mouseDown(event: MouseEvent) {
      const onTools = event.target instanceof Element && event.target.closest(".sketch-tools");
      lifting = hovering && !onTools;
      if (hovering) {
        event.preventDefault();
        stop();
        return;
      }
      // Browsers send mouse events after a tap; touch has its own handlers.
      if (event.timeStamp - lastTouch < 800) return;
      const onSheet = armed.current && event.target instanceof Node && layer.current?.contains(event.target);
      if (event.button !== 0 || !(onSheet || (event.detail === 2 && allowed(event.target)))) return;
      event.preventDefault(); // otherwise the drag selects text
      window.getSelection()?.removeAllRanges();
      begin(event.pageX, event.pageY);
    }

    function mouseUp() {
      if (start && !started && !armed.current) hovering = true;
      else if (!hovering) stop();
    }

    function click(event: MouseEvent) {
      if (!lifting) return;
      lifting = false;
      event.preventDefault();
      event.stopPropagation();
    }

    function mouseMove(event: MouseEvent) {
      // The button can be released outside the window, where no mouseup arrives.
      if (!hovering && !(event.buttons & 1)) stop();
      else extend(event.pageX, event.pageY);
    }

    function touchStart(event: TouchEvent) {
      const touch = event.touches[0];
      lastTouch = event.timeStamp;
      const isSecondTap = event.touches.length === 1 && event.timeStamp - lastTap.time < 350 && Math.hypot(touch.pageX - lastTap.x, touch.pageY - lastTap.y) < 30;
      lastTap = { time: event.timeStamp, x: touch.pageX, y: touch.pageY };
      const onSheet = armed.current && event.touches.length === 1 && event.target instanceof Node && layer.current?.contains(event.target);
      if (onSheet || (isSecondTap && allowed(event.target))) begin(touch.pageX, touch.pageY);
      else stop();
    }

    function touchEnd(event: TouchEvent) {
      lastTouch = event.timeStamp;
      stop();
    }

    function touchMove(event: TouchEvent) {
      if (!start) return;
      event.preventDefault(); // draw instead of scrolling
      extend(event.touches[0].pageX, event.touches[0].pageY);
    }

    function keyDown(event: KeyboardEvent) {
      if (event.target instanceof Element && event.target.closest("input, textarea, [contenteditable]")) return;
      if (event.key === "Escape") {
        // Lifts the pencil, then leaves drawing mode, then clears the page.
        if (start) stop();
        else if (armed.current) setDrawing(false);
        else setStrokes([]);
      }
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "z") setStrokes(current => current.slice(0, -1));
    }

    document.addEventListener("mousedown", mouseDown);
    document.addEventListener("mousemove", mouseMove);
    document.addEventListener("mouseup", mouseUp);
    document.addEventListener("click", click, true);
    document.addEventListener("touchstart", touchStart, { passive: true });
    document.addEventListener("touchmove", touchMove, { passive: false });
    document.addEventListener("touchend", touchEnd);
    document.addEventListener("touchcancel", stop);
    document.addEventListener("keydown", keyDown);
    return () => {
      document.removeEventListener("mousedown", mouseDown);
      document.removeEventListener("mousemove", mouseMove);
      document.removeEventListener("mouseup", mouseUp);
      document.removeEventListener("click", click, true);
      document.removeEventListener("touchstart", touchStart);
      document.removeEventListener("touchmove", touchMove);
      document.removeEventListener("touchend", touchEnd);
      document.removeEventListener("touchcancel", stop);
      document.removeEventListener("keydown", keyDown);
      stop();
    };
  }, []);

  return (
    <>
      <svg ref={layer} className={`sketch-layer${drawing ? " is-drawing" : ""}`} width={size.width} height={size.height} aria-hidden="true">
        <g transform={`translate(${size.width / 2} 0)`}>{strokes.map((stroke, index) => <Line key={index} stroke={stroke} />)}</g>
      </svg>
      <div className="sketch-tools" role="group" aria-label="Drawing tools">
        {drawing && colors.map(option => (
          <button key={option.name} type="button" className="sketch-color" aria-label={`${option.name} pencil`} title={option.name} aria-pressed={color === option.value} onClick={() => setColor(option.value)}>
            <span style={{ background: option.value }} />
          </button>
        ))}
        {(drawing || strokes.length > 0) && <>
          <button type="button" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!strokes.length} onClick={() => setStrokes(current => current.slice(0, -1))}><Undo2 size={18} aria-hidden="true" /></button>
          <button type="button" aria-label="Clear drawing" title="Clear" disabled={!strokes.length} onClick={() => setStrokes([])}><Trash2 size={18} aria-hidden="true" /></button>
        </>}
        <button type="button" aria-label={drawing ? "Stop drawing" : "Draw on this page"} title={drawing ? "Stop drawing (Esc)" : "Draw on this page"} aria-pressed={drawing} onClick={() => setDrawing(value => !value)}>
          {drawing ? <X size={20} aria-hidden="true" /> : <Pencil size={20} aria-hidden="true" />}
        </button>
      </div>
    </>
  );
}

// Each page gets a clean sheet.
export function SketchPad() {
  return <Pad key={usePathname()} />;
}
