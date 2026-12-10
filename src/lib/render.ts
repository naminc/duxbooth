import { geometry, stickerGlyphs, type Layout, type Sticker } from "./catalog";
import { defaultPhoto, type Edit, type Photo } from "./document";
import { applyColor, filterCss } from "./filters";
import { crop, loadImage } from "./photos";
import { stickerPaths } from "./stickers";

const fonts = {
  serif: '"Fraunces Variable", Georgia, serif',
  sans: '"DM Sans Variable", Arial, sans-serif',
  mono: "monospace",
};

export type DrawingContext =
  CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Surface = HTMLCanvasElement | OffscreenCanvas;
export type DrawingPhoto = {
  id: string;
  image: CanvasImageSource;
  width: number;
  height: number;
};

function makeCanvas(width: number, height: number): Surface {
  if (typeof OffscreenCanvas !== "undefined")
    return new OffscreenCanvas(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

const canvasFilters = new WeakMap<object, boolean>();
function supportsCanvasFilter(context: DrawingContext) {
  const kind = Object.getPrototypeOf(context);
  const tested = canvasFilters.get(kind);
  if (tested !== undefined) return tested;
  const canvas =
    typeof OffscreenCanvas !== "undefined" &&
    context.canvas instanceof OffscreenCanvas
      ? new OffscreenCanvas(1, 1)
      : document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const probe = canvas.getContext("2d") as DrawingContext | null;
  let supported = false;
  if (probe && typeof Reflect.get(probe, "filter") === "string") {
    probe.filter = "grayscale(1)";
    probe.fillStyle = "#f00";
    probe.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = probe.getImageData(0, 0, 1, 1).data;
    supported = alpha === 255 && red > 0 && red === green && green === blue;
  }
  canvasFilters.set(kind, supported);
  return supported;
}

function pattern(
  ctx: DrawingContext,
  edit: Edit,
  width: number,
  height: number,
) {
  ctx.save();
  ctx.fillStyle = edit.ink;
  ctx.globalAlpha = 0.25;
  if (edit.pattern === "dots") {
    for (let y = 12; y < height; y += 18)
      for (let x = 12; x < width; x += 18) {
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
  }
  if (edit.pattern === "stripes") {
    ctx.strokeStyle = edit.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -height; x < width; x += 20) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height, height);
    }
    ctx.stroke();
  }
  if (edit.pattern === "film")
    for (let y = 12; y < height - 12; y += 32) {
      ctx.fillRect(7, y, 8, 13);
      ctx.fillRect(width - 15, y, 8, 13);
    }
  ctx.restore();
}

function grain(
  ctx: DrawingContext,
  x: number,
  y: number,
  w: number,
  h: number,
  amount: number,
) {
  ctx.save();
  ctx.globalAlpha = amount * 0.24;
  let seed = 1877;
  for (let i = 0; i < (w * h) / 13; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const px = (seed / 2 ** 32) * w;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    ctx.fillStyle = i % 2 ? "#000" : "#fff";
    ctx.fillRect(x + px, y + (seed / 2 ** 32) * h, 1.3, 1.3);
  }
  ctx.restore();
}

function drawPhoto(
  ctx: DrawingContext,
  rect: ReturnType<typeof geometry>["cells"][number],
  photo: DrawingPhoto,
  edit: Edit,
  scale: number,
) {
  const { x, y, w, h } = rect;
  const adjustments = edit.photo[photo.id] ?? defaultPhoto;
  const source = crop(
    photo.width,
    photo.height,
    w,
    h,
    adjustments.zoom,
    adjustments.mirror ? -adjustments.x : adjustments.x,
    adjustments.y,
  );
  const filter = filterCss(
    adjustments.filter === "inherit" ? edit.filter : adjustments.filter,
    edit.tone,
  );
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(edit.radius, w / 2, h / 2));
  ctx.clip();
  ctx.save();
  if (adjustments.mirror) {
    ctx.translate(2 * x + w, 0);
    ctx.scale(-1, 1);
  }
  if (filter !== "none" && !supportsCanvasFilter(ctx)) {
    const sw = Math.max(1, Math.round(w * scale));
    const sh = Math.max(1, Math.round(h * scale));
    const temporary = makeCanvas(sw, sh);
    const pixels = temporary.getContext("2d", {
      willReadFrequently: true,
    }) as DrawingContext | null;
    if (!pixels) throw new Error("Canvas unavailable.");
    pixels.drawImage(
      photo.image,
      source.x,
      source.y,
      source.w,
      source.h,
      0,
      0,
      sw,
      sh,
    );
    const data = pixels.getImageData(0, 0, sw, sh);
    applyColor(data.data, filter);
    pixels.putImageData(data, 0, 0);
    ctx.drawImage(temporary, x, y, w, h);
    temporary.width = 0;
  } else {
    ctx.filter = filter;
    ctx.drawImage(
      photo.image,
      source.x,
      source.y,
      source.w,
      source.h,
      x,
      y,
      w,
      h,
    );
  }
  ctx.restore();
  if (edit.tone.vignette) {
    const shadow = ctx.createRadialGradient(
      x + w / 2,
      y + h / 2,
      Math.min(w, h) * 0.23,
      x + w / 2,
      y + h / 2,
      Math.hypot(w, h) / 2,
    );
    shadow.addColorStop(0, "transparent");
    shadow.addColorStop(1, `rgba(0,0,0,${edit.tone.vignette * 0.72})`);
    ctx.fillStyle = shadow;
    ctx.fillRect(x, y, w, h);
  }
  if (edit.tone.grain) grain(ctx, x, y, w, h, edit.tone.grain);
  ctx.restore();
}

export function drawSticker(
  ctx: DrawingContext,
  sticker: Sticker,
  width: number,
  height: number,
  ink: string,
) {
  ctx.save();
  ctx.translate(sticker.x * width, sticker.y * height);
  ctx.rotate((sticker.rotation * Math.PI) / 180);
  ctx.fillStyle = ink;
  const size = sticker.size * width;
  if (sticker.kind === "emoji") {
    ctx.font = `600 ${size}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(stickerGlyphs.emoji, 0, 0);
  } else {
    ctx.translate(-size / 2, -size / 2);
    ctx.scale(size / 100, size / 100);
    ctx.fill(new Path2D(stickerPaths[sticker.kind]), "evenodd");
  }
  ctx.restore();
}

function dateText(date: Date, format: Edit["dateFormat"], locale: string) {
  if (format === "local")
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
      date,
    );
  const parts = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ];
  return parts.join(format === "iso" ? "-" : ".");
}

export function drawStrip(
  ctx: DrawingContext,
  layout: Layout,
  edit: Edit,
  photos: DrawingPhoto[],
  options: {
    scale: number;
    transparent: boolean;
    date: Date;
    locale: string;
    overlay?: CanvasImageSource;
  },
) {
  const { width, height, cells, footerY } = geometry(
    layout,
    edit.padding,
    edit.gap,
  );
  ctx.setTransform(options.scale, 0, 0, options.scale, 0, 0);
  ctx.clearRect(0, 0, width + 1, height + 1);
  ctx.imageSmoothingQuality = "high";
  if (!options.transparent) {
    ctx.fillStyle = edit.background;
    ctx.fillRect(0, 0, width + 1, height + 1);
  }
  pattern(ctx, edit, width, height);
  for (const [index, id] of edit.order.entries()) {
    if (!cells[index]) break;
    const photo = photos.find((item) => item.id === id);
    if (photo) drawPhoto(ctx, cells[index], photo, edit, options.scale);
  }
  ctx.strokeStyle = edit.ink;
  if (edit.border) {
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, width - 10, height - 10);
  }
  if (options.overlay) ctx.drawImage(options.overlay, 0, 0, width, height);
  const lines = [
    edit.caption.trim(),
    edit.date ? dateText(options.date, edit.dateFormat, options.locale) : "",
    edit.branding ? "duxbooth." : "",
  ].filter(Boolean);
  ctx.fillStyle = edit.ink;
  ctx.textAlign = edit.align;
  ctx.textBaseline = "middle";
  const safePadding = Math.max(12, edit.padding);
  const captionX =
    edit.align === "left"
      ? safePadding
      : edit.align === "right"
        ? width - safePadding
        : width / 2;
  const size = Math.min(
    edit.fontSize,
    (layout.footer * 0.82) / Math.max(1, lines.length),
  );
  const lineHeight = size * 1.12;
  ctx.font = `500 ${size}px ${fonts[edit.font]}`;
  for (const [index, line] of lines.entries())
    ctx.fillText(
      line,
      captionX,
      footerY + lineHeight * (index - (lines.length - 1) / 2),
      width - safePadding * 2,
    );
  for (const sticker of edit.stickers)
    drawSticker(ctx, sticker, width, height, edit.ink);
}

export function exportScale(layout: Layout, edit: Edit, high: boolean) {
  const { width, height } = geometry(layout, edit.padding, edit.gap);
  return Math.min(
    high ? 2 : 1,
    3600 / Math.max(width, height),
    Math.sqrt(10_000_000 / (width * height)),
  );
}

export type ExportOptions = {
  high: boolean;
  transparent: boolean;
  date: Date;
  locale: string;
  format: "png" | "jpg";
  quality: number;
};

const imageCache = new WeakMap<Blob, Promise<HTMLImageElement>>();
export function decoded(blob: Blob) {
  const existing = imageCache.get(blob);
  if (existing) return existing;
  const result = loadImage(blob);
  imageCache.set(blob, result);
  result.catch(() => imageCache.delete(blob));
  return result;
}

const previewCache = new WeakMap<Blob, Promise<DrawingPhoto>>();
export function previewPhoto(photo: Photo) {
  const previous = previewCache.get(photo.blob);
  if (previous) return previous;
  const result = (async () => {
    const ratio = Math.min(1, 1050 / Math.max(photo.width, photo.height));
    if (ratio === 1) return { ...photo, image: await loadImage(photo.blob) };
    const width = Math.max(1, Math.round(photo.width * ratio));
    const height = Math.max(1, Math.round(photo.height * ratio));
    const surface = makeCanvas(width, height);
    const ctx = surface.getContext("2d") as DrawingContext | null;
    if (!ctx) throw new Error("Canvas unavailable.");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(await loadImage(photo.blob), 0, 0, width, height);
    return { id: photo.id, width, height, image: surface };
  })();
  previewCache.set(photo.blob, result);
  result.catch(() => previewCache.delete(photo.blob));
  return result;
}

export async function readyFonts(edit: Edit) {
  if (!document.fonts) return;
  await Promise.all([
    document.fonts.load(
      `500 32px ${fonts[edit.font]}`,
      edit.caption || "duxbooth.",
    ),
    document.fonts.load('600 32px "DM Sans Variable"'),
  ]);
}

export async function previewStrip(
  canvas: HTMLCanvasElement,
  layout: Layout,
  edit: Edit,
  photos: Photo[],
  options: { scale: number; date: Date; locale: string },
  isStale: () => boolean,
) {
  const [images, overlay] = await Promise.all([
    Promise.all(photos.map(previewPhoto)),
    edit.overlay ? decoded(edit.overlay) : undefined,
    readyFonts(edit),
  ]);
  if (isStale()) return;
  const { width, height } = geometry(layout, edit.padding, edit.gap);
  canvas.width = Math.max(1, Math.round(width * options.scale));
  canvas.height = Math.max(1, Math.round(height * options.scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");
  drawStrip(ctx, layout, edit, images, {
    ...options,
    transparent: false,
    overlay,
  });
}
