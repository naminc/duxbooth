import { geometry, type Layout } from "./catalog";
import type { Edit, Photo } from "./document";
import { encode, loadImage } from "./photos";
import { workerBlob } from "./blob-worker";
import {
  decoded,
  drawStrip,
  exportScale,
  readyFonts,
  type ExportOptions,
} from "./render";

export async function exportStrip(
  layout: Layout,
  edit: Edit,
  photos: Photo[],
  options: ExportOptions,
) {
  const scale = exportScale(layout, edit, options.high);
  const mime = options.format === "png" ? "image/png" : "image/jpeg";
  // Render photo-only exports off-thread. Font and sticker composition uses the page's loaded fonts.
  if (
    !edit.caption &&
    !edit.date &&
    !edit.branding &&
    !edit.stickers.length &&
    typeof OffscreenCanvas !== "undefined" &&
    typeof Worker !== "undefined" &&
    typeof createImageBitmap === "function"
  ) {
    try {
      return await workerBlob(
        new Worker(new URL("./render.worker.ts", import.meta.url)),
        { layout, edit, photos, options },
      );
    } catch {
      // A restrictive host or browser can opt out of workers and use the same renderer on the page.
    }
  }
  await readyFonts(edit);
  const canvas = document.createElement("canvas");
  const { width, height } = geometry(layout, edit.padding, edit.gap);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");
  try {
    const [images, overlay] = await Promise.all([
      Promise.all(
        photos.map(async (photo) => ({
          ...photo,
          image: await loadImage(photo.blob),
        })),
      ),
      edit.overlay ? decoded(edit.overlay) : undefined,
    ]);
    drawStrip(ctx, layout, edit, images, {
      ...options,
      scale,
      transparent: options.format === "png" && options.transparent,
      overlay,
    });
    return await encode(canvas, mime, options.quality);
  } finally {
    canvas.width = 0;
  }
}
