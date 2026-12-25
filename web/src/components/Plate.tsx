import { useEffect, useRef } from "react";
import { drawHeat } from "../lib/heat";
import type { Prediction } from "../lib/types";

export type Photo = { src: string; w: number; h: number; bitmap: ImageBitmap };

export function Plate({ photo, pred, shown, blend, busy }: { photo: Photo; pred: Prediction | null; shown: number; blend: number; busy: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (pred && canvas.current) drawHeat(canvas.current, pred.cams[shown]);
  }, [pred, shown]);

  const ratio = photo.w / photo.h;
  return (
    <div
      className={`relative mx-auto w-full overflow-hidden rounded-xl border border-line bg-deep ${busy ? "reading" : ""}`}
      style={{ maxWidth: ratio >= 1 ? 640 : 460 * ratio + 80, aspectRatio: `${photo.w} / ${photo.h}`, maxHeight: "68vh" }}
    >
      <img src={photo.src} alt="The leaf photo you chose" className="block size-full object-fill" />
      <canvas ref={canvas} aria-hidden data-testid="heat" className="absolute inset-0 size-full" style={{ opacity: pred ? blend : 0 }} />
    </div>
  );
}
