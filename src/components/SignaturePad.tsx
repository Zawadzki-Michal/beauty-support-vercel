"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

export type SignaturePadHandle = {
  isEmpty: () => boolean;
  clear: () => void;
  toDataURL: () => string;
};

const SignaturePad = forwardRef<SignaturePadHandle>(function SignaturePad(_props, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // Backing-store scaling so strokes stay crisp on high-DPI tablets.
    const ratio = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    ctx.scale(ratio, ratio);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1c1917";
  }, []);

  function pointFromEvent(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  // Pointer Events (not separate mouse/touch handlers) so one code path
  // covers mouse, finger, and stylus input on a tablet. Combined with the
  // touch-action:none below, this avoids the classic canvas-drawing bug
  // where a browser's default touch scrolling wins a race against a
  // touchmove handler's preventDefault() (React can register those as
  // passive, silently ignoring preventDefault) — pointer events don't have
  // that footgun, and touch-action:none stops the scroll gesture before it
  // starts.
  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault();
    const canvas = canvasRef.current!;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const ctx = canvas.getContext("2d")!;
    const { x, y } = pointFromEvent(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    e.preventDefault();
    const ctx = canvasRef.current!.getContext("2d")!;
    const { x, y } = pointFromEvent(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasDrawn(true);
  }

  function end(e: React.PointerEvent<HTMLCanvasElement>) {
    drawingRef.current = false;
    if (e.pointerId != null) canvasRef.current?.releasePointerCapture(e.pointerId);
  }

  useImperativeHandle(ref, () => ({
    isEmpty: () => !hasDrawn,
    clear: () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      setHasDrawn(false);
    },
    toDataURL: () => canvasRef.current!.toDataURL("image/png"),
  }));

  return (
    <canvas
      ref={canvasRef}
      className="h-48 w-full touch-none rounded-2xl border border-gold-200 bg-white dark:border-stone-700"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    />
  );
});

export default SignaturePad;
