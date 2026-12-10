import { workerBlob } from "./blob-worker";
import { geometry, type Layout } from "./catalog";
import type { Edit, Photo } from "./document";
import type { Animation } from "./gif-encode";
import { decoded, drawStrip, previewPhoto, readyFonts } from "./render";

export async function exportGif(
  layout: Layout,
  edit: Edit,
  photos: Photo[],
  options: { date: Date; locale: string },
) {
  const { width, height } = geometry(layout, edit.padding, edit.gap);
  const scale = Math.min(1, 520 / width, 880 / height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable.");
  const animation: Animation = {
    width: canvas.width,
    height: canvas.height,
    frames: [],
  };
  try {
    const [images, overlay] = await Promise.all([
      Promise.all(photos.map(previewPhoto)),
      edit.overlay ? decoded(edit.overlay) : undefined,
      readyFonts(edit),
    ]);
    for (const [index] of edit.order.entries()) {
      const frame = { ...edit, order: edit.order.slice(0, index + 1) };
      ctx.save();
      drawStrip(ctx, layout, frame, images, {
        ...options,
        scale,
        transparent: false,
        overlay,
      });
      ctx.restore();
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      animation.frames.push(new Uint8ClampedArray(pixels));
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  } finally {
    canvas.width = 0;
  }
  if (typeof Worker !== "undefined") {
    try {
      // Structured cloning preserves the frames for the fallback if a host blocks workers.
      return await workerBlob(
        new Worker(new URL("./gif.worker.ts", import.meta.url)),
        animation,
      );
    } catch {
      /* Fall through to the same encoder on the page. */
    }
  }
  return (await import("./gif-encode")).encodeAnimation(animation);
}
