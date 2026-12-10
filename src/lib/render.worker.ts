import { geometry, type Layout } from "./catalog";
import type { Edit, Photo } from "./document";
import { drawStrip, exportScale, type ExportOptions } from "./render";

self.onmessage = async ({
  data,
}: MessageEvent<{
  layout: Layout;
  edit: Edit;
  photos: Photo[];
  options: ExportOptions;
}>) => {
  const { layout, edit, photos, options } = data;
  const decoded: ImageBitmap[] = [];
  try {
    const images = [];
    // Decode one photo at a time to avoid spikes on mobile devices.
    for (const photo of photos) {
      const image = await createImageBitmap(photo.blob);
      decoded.push(image);
      images.push({ ...photo, image });
    }
    const overlay = edit.overlay
      ? await createImageBitmap(edit.overlay)
      : undefined;
    if (overlay) decoded.push(overlay);
    const { width, height } = geometry(layout, edit.padding, edit.gap);
    const scale = exportScale(layout, edit, options.high);
    const canvas = new OffscreenCanvas(
      Math.round(width * scale),
      Math.round(height * scale),
    );
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable.");
    const png = options.format === "png";
    drawStrip(context, layout, edit, images, {
      ...options,
      scale,
      transparent: png && options.transparent,
      overlay,
    });
    self.postMessage(
      await canvas.convertToBlob({
        type: png ? "image/png" : "image/jpeg",
        quality: options.quality,
      }),
    );
    canvas.width = 0;
  } catch (error) {
    self.postMessage(
      error instanceof Error ? error.message : "Image export failed.",
    );
  } finally {
    decoded.forEach((image) => image.close());
  }
};
