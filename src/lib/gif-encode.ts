import { GIFEncoder, applyPalette, quantize } from "gifenc";

export type Animation = {
  width: number;
  height: number;
  frames: Uint8ClampedArray<ArrayBuffer>[];
};

export function encodeAnimation({ width, height, frames }: Animation) {
  const encoder = GIFEncoder();
  for (const [index, rgba] of frames.entries()) {
    const palette = quantize(rgba, 256, { format: "rgb444" });
    const bitmap = applyPalette(rgba, palette, "rgb444");
    encoder.writeFrame(bitmap, width, height, {
      palette,
      delay: index === frames.length - 1 ? 1450 : 460,
      repeat: 0,
    });
  }
  encoder.finish();
  return new Blob([encoder.bytes()], { type: "image/gif" });
}
