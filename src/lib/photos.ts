import type { Photo } from "./document";

export const MAX_FILE_BYTES = 30 * 1024 * 1024;
const MAX_EDGE = 2400;
export const uploadTypes =
  "image/jpeg,image/png,image/webp,image/avif,image/gif";

export function encode(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Image encoding failed.")),
      mime,
      quality,
    );
  });
}

export async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function normalize(
  source: CanvasImageSource,
  width: number,
  height: number,
  mirror = false,
): Promise<Photo> {
  if (!width || !height) throw new Error("Image has no dimensions.");
  const scale = Math.min(
    1,
    MAX_EDGE / Math.max(width, height),
    Math.sqrt(4_000_000 / (width * height)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Canvas unavailable.");
  try {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    if (mirror) {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    const blob = await encode(canvas, "image/jpeg", 0.94);
    return {
      id: crypto.randomUUID(),
      blob,
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    canvas.width = 0;
  }
}

export async function importPhoto(file: File) {
  if (!uploadTypes.split(",").includes(file.type) || file.size > MAX_FILE_BYTES)
    throw new Error("Unsupported image.");
  const image = await loadImage(file);
  return normalize(image, image.naturalWidth, image.naturalHeight);
}

export async function importOverlay(file: File) {
  if (file.type !== "image/png" || file.size > MAX_FILE_BYTES)
    throw new Error("Invalid PNG.");
  const image = await loadImage(file);
  const { naturalWidth: width, naturalHeight: height } = image;
  if (width < 32 || height < 32 || width > 3600 || height > 3600)
    throw new Error("Invalid overlay dimensions.");
  return file;
}

export function capturePhoto(video: HTMLVideoElement, mirror: boolean) {
  return normalize(video, video.videoWidth, video.videoHeight, mirror);
}

export function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

export function crop(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
  zoom = 1,
  x = 0,
  y = 0,
) {
  const scale =
    Math.max(targetWidth / sourceWidth, targetHeight / sourceHeight) *
    Math.max(1, zoom);
  const w = Math.min(sourceWidth, targetWidth / scale);
  const h = Math.min(sourceHeight, targetHeight / scale);
  return {
    w,
    h,
    x: ((sourceWidth - w) * (1 + Math.min(1, Math.max(-1, x)))) / 2,
    y: ((sourceHeight - h) * (1 + Math.min(1, Math.max(-1, y)))) / 2,
  };
}
