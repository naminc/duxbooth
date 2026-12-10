import {
  frames,
  type Frame,
  type Layout,
  type Sticker,
  type Pattern,
  type StickerKind,
} from "./catalog";
import { neutral, type Filter, type Tone } from "./filters";

export type Photo = { id: string; blob: Blob; width: number; height: number };
export type PhotoEdit = {
  zoom: number;
  x: number;
  y: number;
  mirror: boolean;
  filter: Filter | "inherit";
};
export const defaultPhoto: PhotoEdit = {
  zoom: 1,
  x: 0,
  y: 0,
  mirror: false,
  filter: "inherit",
};
export type Edit = {
  frameId: string;
  background: string;
  ink: string;
  pattern: Pattern;
  padding: number;
  gap: number;
  radius: number;
  border: boolean;
  filter: Filter;
  tone: Tone;
  photo: Record<string, PhotoEdit>;
  order: string[];
  caption: string;
  font: Frame["font"];
  fontSize: number;
  align: "left" | "center" | "right";
  date: boolean;
  dateFormat: "local" | "iso" | "dots";
  branding: boolean;
  stickers: Sticker[];
  overlay?: Blob;
};

export const makeSticker = (kind: StickerKind): Sticker => ({
  id: crypto.randomUUID(),
  kind,
  x: 0.83,
  y: 0.94,
  size: 0.09,
  rotation: -11,
});

export function applyFrame(edit: Edit, frame: Frame): Edit {
  return {
    ...edit,
    frameId: frame.id,
    background: frame.background,
    ink: frame.ink,
    pattern: frame.pattern,
    border: frame.border,
    font: frame.font,
    stickers: frame.sticker ? [makeSticker(frame.sticker)] : [],
  };
}

export function initialEdit(
  layout: Layout,
  photos: Photo[],
  frame: Frame = frames[0],
): Edit {
  return applyFrame(
    {
      frameId: frame.id,
      background: frame.background,
      ink: frame.ink,
      pattern: frame.pattern,
      border: frame.border,
      font: frame.font,
      padding: layout.padding,
      gap: layout.gap,
      radius: 0,
      filter: "original",
      tone: { ...neutral },
      photo: {},
      order: photos.map(({ id }) => id),
      caption: "",
      fontSize: 35,
      align: "center",
      date: false,
      dateFormat: "local",
      branding: false,
      stickers: [],
    },
    frame,
  );
}

export type History<T> = { past: T[]; present: T; future: T[] };
export type HistoryAction<T> =
  { type: "set"; update: (value: T) => T } | { type: "undo" | "redo" };

export function historyReducer<T>(
  history: History<T>,
  action: HistoryAction<T>,
): History<T> {
  if (action.type === "set") {
    const present = action.update(history.present);
    if (present === history.present) return history;
    return {
      past: [...history.past.slice(-29), history.present],
      present,
      future: [],
    };
  }
  if (action.type === "undo" && history.past.length) {
    return {
      past: history.past.slice(0, -1),
      present: history.past.at(-1)!,
      future: [history.present, ...history.future],
    };
  }
  if (action.type === "redo" && history.future.length) {
    return {
      past: [...history.past, history.present],
      present: history.future[0],
      future: history.future.slice(1),
    };
  }
  return history;
}

export const freshHistory = <T>(present: T): History<T> => ({
  present,
  past: [],
  future: [],
});

export function filename(date: Date, extension: "png" | "jpg" | "gif") {
  const pad = (part: number) => String(part).padStart(2, "0");
  return `duxbooth-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}.${extension}`;
}
