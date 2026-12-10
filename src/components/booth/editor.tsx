"use client";

import {
  ChevronLeft,
  Download,
  Image,
  Layers,
  Palette,
  Redo2,
  RotateCcw,
  Share2,
  Sparkles,
  Type,
  Undo2,
} from "lucide-react";
import {
  useEffect,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent,
} from "react";
import {
  colors,
  frames,
  geometry,
  stickerGlyphs,
  type Layout,
  type Sticker,
  type StickerKind,
} from "@/lib/catalog";
import {
  applyFrame,
  defaultPhoto,
  filename,
  freshHistory,
  historyReducer,
  initialEdit,
  makeSticker,
  type Edit,
  type Photo,
  type PhotoEdit,
} from "@/lib/document";
import { filters, type Tone } from "@/lib/filters";
import { importOverlay } from "@/lib/photos";
import { exportStrip } from "@/lib/export";
import { previewStrip } from "@/lib/render";
import { stickerPaths } from "@/lib/stickers";
import { useLanguage } from "../language";
import { Thumb } from "./thumb";

const tabs = [
  { id: "frame", name: "Frame", vi: "Khung", icon: Palette },
  { id: "photos", name: "Photos", vi: "Ảnh", icon: Image },
  { id: "text", name: "Text", vi: "Chữ", icon: Type },
  { id: "stickers", name: "Stickers", vi: "Nhãn dán", icon: Sparkles },
  { id: "export", name: "Export", vi: "Xuất ảnh", icon: Download },
] as const;
type Tab = (typeof tabs)[number]["id"];
const tones: [keyof Tone, string, string, number, number, number][] = [
  ["brightness", "Brightness", "Độ sáng", 0.5, 1.5, 0.05],
  ["contrast", "Contrast", "Tương phản", 0.5, 1.5, 0.05],
  ["saturation", "Saturation", "Độ bão hòa", 0, 2, 0.05],
  ["exposure", "Exposure", "Phơi sáng", -1, 1, 0.05],
  ["temperature", "Temperature", "Nhiệt độ màu", -1, 1, 0.05],
  ["grain", "Grain", "Hạt phim", 0, 1, 0.05],
  ["vignette", "Vignette", "Tối góc", 0, 1, 0.05],
];

type Props = {
  layout: Layout;
  photos: Photo[];
  initial: Edit;
  date: number;
  onChange: (edit: Edit) => void;
  onReview: () => void;
};

export default function Editor({
  layout,
  photos,
  initial,
  date,
  onChange,
  onReview,
}: Props) {
  const { lang, t } = useLanguage();
  const [history, dispatch] = useReducer(
    historyReducer<Edit>,
    initial,
    freshHistory<Edit>,
  );
  const edit = history.present;
  const [tab, setTab] = useState<Tab>("frame");
  const [selectedPhoto, setSelectedPhoto] = useState(edit.order[0]);
  const [selectedSticker, setSelectedSticker] = useState<string>();
  const [drag, setDrag] = useState<{ id: string; x: number; y: number }>();
  const dragRef = useRef<typeof drag>(undefined);
  const anchor = useRef<{ dx: number; dy: number } | undefined>(undefined);
  const [format, setFormat] = useState<"png" | "jpg" | "gif">("png");
  const [quality, setQuality] = useState(0.92);
  const [high, setHigh] = useState(false);
  const [transparent, setTransparent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preparedShare, setPreparedShare] = useState<{
    edit: Edit;
    key: string;
    file: File;
  }>();
  const [message, setMessage] = useState<
    "ready" | "export" | "overlay" | "preview" | null
  >(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const { width, height } = geometry(layout, edit.padding, edit.gap);
  const photo = edit.photo[selectedPhoto] ?? defaultPhoto;
  const sticker = edit.stickers.find((item) => item.id === selectedSticker);
  const locale = lang === "vi" ? "vi-VN" : "en";
  const extensionLabel = format === "jpg" ? "JPEG" : format.toUpperCase();
  const shareKey = [format, quality, high, transparent, locale].join("|");
  const shareCopy =
    preparedShare?.edit === edit && preparedShare.key === shareKey
      ? preparedShare.file
      : undefined;

  useEffect(() => {
    onChange(edit);
  }, [edit, onChange]);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let stale = false;
    const frame = requestAnimationFrame(() => {
      const previewWidth = Math.min(
        1100,
        Math.max(
          350,
          Math.round(
            (surface.current?.clientWidth ?? 450) *
              Math.min(devicePixelRatio, 2),
          ),
        ),
      );
      const current = drag
        ? {
            ...edit,
            stickers: edit.stickers.map((item) =>
              item.id === drag.id ? { ...item, x: drag.x, y: drag.y } : item,
            ),
          }
        : edit;
      void previewStrip(
        element,
        layout,
        current,
        photos,
        { scale: previewWidth / width, date: new Date(date), locale },
        () => stale,
      ).catch(() => {
        if (!stale) setMessage("preview");
      });
    });
    return () => {
      stale = true;
      cancelAnimationFrame(frame);
    };
  }, [date, drag, edit, layout, locale, photos, width]);

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest("input,select,textarea,[contenteditable]")
      )
        return;
      if (
        (event.ctrlKey || event.metaKey) &&
        ["z", "y"].includes(event.key.toLowerCase())
      ) {
        event.preventDefault();
        dispatch({
          type:
            event.key.toLowerCase() === "y" || event.shiftKey ? "redo" : "undo",
        });
      }
    }
    addEventListener("keydown", keyboard);
    return () => removeEventListener("keydown", keyboard);
  }, []);

  const update = (patch: Partial<Edit>) =>
    dispatch({ type: "set", update: (state) => ({ ...state, ...patch }) });
  const updatePhoto = (patch: Partial<PhotoEdit>) =>
    dispatch({
      type: "set",
      update: (state) => ({
        ...state,
        photo: {
          ...state.photo,
          [selectedPhoto]: {
            ...(state.photo[selectedPhoto] ?? defaultPhoto),
            ...patch,
          },
        },
      }),
    });
  function updateSticker(id: string, patch: Partial<Sticker>) {
    dispatch({
      type: "set",
      update: (state) => ({
        ...state,
        stickers: state.stickers.map((item) =>
          item.id === id ? { ...item, ...patch } : item,
        ),
      }),
    });
  }
  function shiftPhoto(direction: number) {
    const nextOrder = [...edit.order];
    const index = nextOrder.indexOf(selectedPhoto);
    const other = index + direction;
    if (index < 0 || other < 0 || other >= nextOrder.length) return;
    [nextOrder[index], nextOrder[other]] = [nextOrder[other], nextOrder[index]];
    update({ order: nextOrder });
  }
  function addSticker(kind: StickerKind) {
    const item = makeSticker(kind);
    item.x = 0.25 + (edit.stickers.length % 4) * 0.17;
    item.y = 0.79 + (edit.stickers.length % 3) * 0.055;
    setSelectedSticker(item.id);
    update({ stickers: [...edit.stickers, item] });
  }

  function pointerStart(event: PointerEvent<HTMLButtonElement>, item: Sticker) {
    const bounds = surface.current?.getBoundingClientRect();
    if (!bounds || event.button !== 0) return;
    setSelectedSticker(item.id);
    anchor.current = {
      dx: (event.clientX - bounds.left) / bounds.width - item.x,
      dy: (event.clientY - bounds.top) / bounds.height - item.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: PointerEvent<HTMLButtonElement>, item: Sticker) {
    const bounds = surface.current?.getBoundingClientRect();
    if (
      !bounds ||
      !anchor.current ||
      !event.currentTarget.hasPointerCapture(event.pointerId)
    )
      return;
    const radius = item.size * 0.55;
    const vertical = (radius * bounds.width) / bounds.height;
    const x = (event.clientX - bounds.left) / bounds.width - anchor.current.dx;
    const y = (event.clientY - bounds.top) / bounds.height - anchor.current.dy;
    dragRef.current = {
      id: item.id,
      x: Math.min(1 - radius, Math.max(radius, x)),
      y: Math.min(1 - vertical, Math.max(vertical, y)),
    };
    setDrag(dragRef.current);
  }
  function pointerEnd(commit: boolean) {
    const target = dragRef.current;
    if (commit && target)
      updateSticker(target.id, { x: target.x, y: target.y });
    anchor.current = undefined;
    dragRef.current = undefined;
    setDrag(undefined);
  }

  async function overlay(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setMessage(null);
    try {
      update({ overlay: await importOverlay(file) });
    } catch {
      setMessage("overlay");
    }
  }

  async function save(share: boolean) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const options = {
        quality,
        high,
        transparent,
        date: new Date(date),
        locale,
      };
      const blob =
        (share && shareCopy) ||
        (format === "gif"
          ? await (
              await import("@/lib/gif-export")
            ).exportGif(layout, edit, photos, options)
          : await exportStrip(layout, edit, photos, { ...options, format }));
      const name =
        blob instanceof File ? blob.name : filename(new Date(), format);
      if (share) {
        const file =
          blob instanceof File
            ? blob
            : new File([blob], name, { type: blob.type });
        if (navigator.canShare?.({ files: [file] })) {
          if (!shareCopy && navigator.userActivation?.isActive === false) {
            setPreparedShare({ edit, key: shareKey, file });
            return;
          }
          setPreparedShare(undefined);
          try {
            await navigator.share({ files: [file] });
            return;
          } catch (error) {
            if (error instanceof DOMException && error.name === "AbortError")
              return;
          }
        }
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setMessage("ready");
    } catch {
      setMessage("export");
    } finally {
      setBusy(false);
    }
  }

  const stickerLabels: Record<StickerKind, string> = {
    heart: t("Heart", "Trái tim"),
    star: t("Star", "Ngôi sao"),
    sparkle: t("Sparkle", "Lấp lánh"),
    bow: t("Bow", "Nơ"),
    flower: t("Flower", "Hoa"),
    diamond: t("Diamond", "Hình thoi"),
    film: t("Film", "Phim"),
    emoji: t("Smile", "Mặt cười"),
  };

  return (
    <div className="editor-grid">
      <div className="editor-left">
        <div className="editor-preview">
          <div
            className="strip-surface"
            ref={surface}
            style={
              {
                aspectRatio: `${width}/${height}`,
                "--print-ratio": width / height,
              } as React.CSSProperties
            }
          >
            <canvas
              ref={canvas}
              role="img"
              aria-label={t("Live photo strip preview", "Xem trước dải ảnh")}
            />
            {tab === "stickers" &&
              edit.stickers.map((item) => {
                const point = drag?.id === item.id ? drag : item;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="sticker-handle"
                    aria-label={stickerLabels[item.kind]}
                    aria-pressed={item.id === selectedSticker}
                    style={{
                      left: `${point.x * 100}%`,
                      top: `${point.y * 100}%`,
                      width: `${Math.max(8, item.size * 113)}%`,
                    }}
                    onFocus={() => setSelectedSticker(item.id)}
                    onPointerDown={(event) => pointerStart(event, item)}
                    onPointerMove={(event) => pointerMove(event, item)}
                    onPointerUp={() => pointerEnd(true)}
                    onPointerCancel={() => pointerEnd(false)}
                    onKeyDown={(event) => {
                      const offsets: Record<string, [number, number]> = {
                        ArrowLeft: [-0.015, 0],
                        ArrowRight: [0.015, 0],
                        ArrowUp: [0, -0.015],
                        ArrowDown: [0, 0.015],
                      };
                      const offset = offsets[event.key];
                      if (!offset) return;
                      event.preventDefault();
                      updateSticker(item.id, {
                        x: Math.min(0.94, Math.max(0.06, item.x + offset[0])),
                        y: Math.min(0.97, Math.max(0.03, item.y + offset[1])),
                      });
                    }}
                  />
                );
              })}
          </div>
        </div>
        <div className="editor-history">
          <button type="button" className="text-link" onClick={onReview}>
            <ChevronLeft size={17} aria-hidden />
            {t("Review photos", "Xem lại ảnh")}
          </button>
          <button
            type="button"
            className="icon-button"
            disabled={!history.past.length}
            aria-label={t("Undo", "Hoàn tác")}
            title={t("Undo", "Hoàn tác")}
            onClick={() => dispatch({ type: "undo" })}
          >
            <Undo2 size={18} />
          </button>
          <button
            type="button"
            className="icon-button"
            disabled={!history.future.length}
            aria-label={t("Redo", "Làm lại")}
            title={t("Redo", "Làm lại")}
            onClick={() => dispatch({ type: "redo" })}
          >
            <Redo2 size={18} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={t("Reset customization", "Đặt lại tùy chỉnh")}
            title={t("Reset customization", "Đặt lại tùy chỉnh")}
            onClick={() => update(initialEdit(layout, photos))}
          >
            <RotateCcw size={17} />
          </button>
        </div>
        {message === "preview" && (
          <p role="alert" className="notice">
            {t(
              "The preview could not be drawn.",
              "Không thể vẽ bản xem trước.",
            )}
          </p>
        )}
      </div>
      <aside className="control-panel editor-panel">
        <div
          className="editor-tabs"
          role="group"
          aria-label={t("Editor tools", "Công cụ chỉnh sửa")}
        >
          {tabs.map(({ id, name, vi, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === tab}
              onClick={() => {
                setTab(id);
                setMessage(null);
              }}
            >
              <Icon size={19} aria-hidden />
              {t(name, vi)}
            </button>
          ))}
        </div>
        {tab === "frame" && (
          <div className="editor-fields">
            <h2>{t("Frame & color", "Khung và màu")}</h2>
            <label className="field">
              {t("Frame preset", "Khung có sẵn")}
              <select
                value={edit.frameId}
                onChange={(event) => {
                  const frame = frames.find(
                    (item) => item.id === event.target.value,
                  );
                  if (frame)
                    dispatch({
                      type: "set",
                      update: (state) => applyFrame(state, frame),
                    });
                }}
              >
                {frames.map((frame) => (
                  <option value={frame.id} key={frame.id}>
                    {t(frame.name, frame.vi)}
                  </option>
                ))}
              </select>
            </label>
            <div
              className="swatches"
              role="group"
              aria-label={t("Frame colors", "Màu khung")}
            >
              {colors.map((color) => (
                <button
                  type="button"
                  key={color}
                  style={{ background: color }}
                  aria-label={color}
                  aria-pressed={edit.background.toUpperCase() === color}
                  onClick={() => update({ background: color })}
                />
              ))}
            </div>
            <label className="color-field">
              {t("Custom frame color", "Màu khung tùy chọn")}
              <input
                type="color"
                value={edit.background}
                onChange={(event) => update({ background: event.target.value })}
              />
            </label>
            <label className="field">
              {t("Pattern", "Họa tiết")}
              <select
                value={edit.pattern}
                onChange={(event) =>
                  update({ pattern: event.target.value as Edit["pattern"] })
                }
              >
                <option value="plain">{t("Solid", "Trơn")}</option>
                <option value="dots">{t("Dots", "Chấm bi")}</option>
                <option value="stripes">{t("Stripes", "Sọc")}</option>
                <option value="film">
                  {t("Film perforations", "Lỗ băng phim")}
                </option>
              </select>
            </label>
            <Range
              label={t("Padding", "Viền khung")}
              value={edit.padding}
              min={0}
              max={100}
              change={(padding) => update({ padding })}
            />
            {layout.rows * layout.columns > 1 && (
              <Range
                label={t("Photo spacing", "Khoảng cách ảnh")}
                value={edit.gap}
                min={0}
                max={75}
                change={(gap) => update({ gap })}
              />
            )}
            <Range
              label={t("Photo corners", "Bo góc ảnh")}
              value={edit.radius}
              min={0}
              max={80}
              change={(radius) => update({ radius })}
            />
            <label className="check">
              <input
                type="checkbox"
                checked={edit.border}
                onChange={(event) => update({ border: event.target.checked })}
              />
              {t("Outline border", "Đường viền ngoài")}
            </label>
            <label className="field">
              {t("Custom PNG overlay", "Lớp phủ PNG tùy chỉnh")}
              <input
                type="file"
                accept="image/png"
                onChange={(event) => void overlay(event)}
              />
            </label>
            {edit.overlay && (
              <button
                type="button"
                className="text-link"
                onClick={() => update({ overlay: undefined })}
              >
                {t("Remove overlay", "Xóa lớp phủ")}
              </button>
            )}
            {message === "overlay" && (
              <p className="notice" role="alert">
                {t(
                  "Choose a PNG under 30 MB and 32–3600 px on each side.",
                  "Hãy chọn PNG dưới 30 MB với mỗi cạnh từ 32–3600 px.",
                )}
              </p>
            )}
          </div>
        )}
        {tab === "photos" && (
          <div className="editor-fields">
            <h2>{t("Photos & filters", "Ảnh và bộ lọc")}</h2>
            <label className="field">
              {t("Filter for all photos", "Bộ lọc cho mọi ảnh")}
              <select
                value={edit.filter}
                onChange={(event) =>
                  update({ filter: event.target.value as Edit["filter"] })
                }
              >
                {filters.map((item) => (
                  <option key={item.id} value={item.id}>
                    {t(item.label, item.vi)}
                  </option>
                ))}
              </select>
            </label>
            <details className="compact-details">
              <summary>{t("Tone adjustments", "Chỉnh tông màu")}</summary>
              {tones.map(([key, en, vi, min, max, step]) => (
                <Range
                  key={key}
                  label={t(en, vi)}
                  min={min}
                  max={max}
                  step={step}
                  value={edit.tone[key]}
                  change={(value) =>
                    update({ tone: { ...edit.tone, [key]: value } })
                  }
                />
              ))}
            </details>
            <div
              className="photo-picker"
              role="group"
              aria-label={t("Select photo", "Chọn ảnh")}
            >
              {edit.order.map((id, index) => (
                <button
                  type="button"
                  key={id}
                  aria-label={t(
                    `Select photo ${index + 1}`,
                    `Chọn ảnh ${index + 1}`,
                  )}
                  aria-pressed={selectedPhoto === id}
                  onClick={() => setSelectedPhoto(id)}
                >
                  <Thumb
                    photo={photos.find((item) => item.id === id) ?? null}
                    alt=""
                  />
                </button>
              ))}
            </div>
            <div className="inline-actions">
              <button
                type="button"
                className="button secondary small"
                disabled={edit.order.indexOf(selectedPhoto) < 1}
                onClick={() => shiftPhoto(-1)}
              >
                {t("Move earlier", "Đưa lên trước")}
              </button>
              <button
                type="button"
                className="button secondary small"
                disabled={
                  edit.order.indexOf(selectedPhoto) === edit.order.length - 1
                }
                onClick={() => shiftPhoto(1)}
              >
                {t("Move later", "Đưa về sau")}
              </button>
            </div>
            <label className="field">
              {t("Selected photo filter", "Bộ lọc của ảnh này")}
              <select
                value={photo.filter}
                onChange={(event) =>
                  updatePhoto({
                    filter: event.target.value as PhotoEdit["filter"],
                  })
                }
              >
                <option value="inherit">
                  {t("Use global filter", "Dùng bộ lọc chung")}
                </option>
                {filters.map((item) => (
                  <option key={item.id} value={item.id}>
                    {t(item.label, item.vi)}
                  </option>
                ))}
              </select>
            </label>
            <Range
              label={t("Zoom", "Thu phóng")}
              min={1}
              max={3}
              step={0.05}
              value={photo.zoom}
              change={(zoom) => updatePhoto({ zoom })}
            />
            <Range
              label={t("Horizontal position", "Vị trí theo chiều ngang")}
              min={-1}
              max={1}
              step={0.025}
              value={photo.x}
              change={(x) => updatePhoto({ x })}
            />
            <Range
              label={t("Vertical position", "Vị trí theo chiều dọc")}
              min={-1}
              max={1}
              step={0.025}
              value={photo.y}
              change={(y) => updatePhoto({ y })}
            />
            <label className="check">
              <input
                type="checkbox"
                checked={photo.mirror}
                onChange={(event) =>
                  updatePhoto({ mirror: event.target.checked })
                }
              />
              {t("Mirror selected photo", "Lật ảnh đã chọn")}
            </label>
            <button type="button" className="text-link" onClick={onReview}>
              {t("Replace a photo", "Thay một ảnh")}
            </button>
          </div>
        )}
        {tab === "text" && (
          <div className="editor-fields">
            <h2>{t("Caption & date", "Chú thích và ngày")}</h2>
            <label className="field">
              {t("Caption", "Chú thích")}
              <input
                type="text"
                maxLength={100}
                placeholder={t("A moment to remember", "Khoảnh khắc đáng nhớ")}
                value={edit.caption}
                onChange={(event) => update({ caption: event.target.value })}
              />
            </label>
            <label className="field">
              {t("Font", "Phông chữ")}
              <select
                value={edit.font}
                onChange={(event) =>
                  update({ font: event.target.value as Edit["font"] })
                }
              >
                <option value="serif">Fraunces</option>
                <option value="sans">DM Sans</option>
                <option value="mono">{t("Monospace", "Chữ đơn cách")}</option>
              </select>
            </label>
            <Range
              label={t("Font size", "Cỡ chữ")}
              min={12}
              max={80}
              value={edit.fontSize}
              change={(fontSize) => update({ fontSize })}
            />
            <label className="color-field">
              {t("Text and sticker color", "Màu chữ và nhãn")}
              <input
                type="color"
                value={edit.ink}
                onChange={(event) => update({ ink: event.target.value })}
              />
            </label>
            <label className="field">
              {t("Alignment", "Căn lề")}
              <select
                value={edit.align}
                onChange={(event) =>
                  update({ align: event.target.value as Edit["align"] })
                }
              >
                <option value="left">{t("Left", "Trái")}</option>
                <option value="center">{t("Center", "Giữa")}</option>
                <option value="right">{t("Right", "Phải")}</option>
              </select>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={edit.date}
                onChange={(event) => update({ date: event.target.checked })}
              />
              {t("Add date stamp", "Thêm ngày")}
            </label>
            {edit.date && (
              <label className="field">
                {t("Date format", "Định dạng ngày")}
                <select
                  value={edit.dateFormat}
                  onChange={(event) =>
                    update({
                      dateFormat: event.target.value as Edit["dateFormat"],
                    })
                  }
                >
                  <option value="local">
                    {t("Local date", "Ngày địa phương")}
                  </option>
                  <option value="iso">YYYY-MM-DD</option>
                  <option value="dots">YYYY.MM.DD</option>
                </select>
              </label>
            )}
            <label className="check">
              <input
                type="checkbox"
                checked={edit.branding}
                onChange={(event) => update({ branding: event.target.checked })}
              />
              {t("Add DuxBooth wordmark", "Thêm chữ DuxBooth")}
            </label>
          </div>
        )}
        {tab === "stickers" && (
          <div className="editor-fields">
            <h2>{t("Stickers", "Nhãn dán")}</h2>
            <div
              className="sticker-picker"
              role="group"
              aria-label={t("Add a sticker", "Thêm nhãn dán")}
            >
              {(Object.keys(stickerGlyphs) as StickerKind[]).map((kind) => (
                <button
                  type="button"
                  key={kind}
                  disabled={edit.stickers.length >= 25}
                  aria-label={t("Add", "Thêm") + " " + stickerLabels[kind]}
                  onClick={() => addSticker(kind)}
                >
                  {kind === "emoji" ? (
                    stickerGlyphs.emoji
                  ) : (
                    <svg
                      viewBox="0 0 100 100"
                      width="23"
                      height="23"
                      aria-hidden="true"
                    >
                      <path
                        d={stickerPaths[kind]}
                        fill="currentColor"
                        fillRule="evenodd"
                      />
                    </svg>
                  )}
                </button>
              ))}
            </div>
            {edit.stickers.length > 0 && (
              <label className="field">
                {t("Selected sticker", "Nhãn đã chọn")}
                <select
                  value={selectedSticker ?? ""}
                  onChange={(event) => setSelectedSticker(event.target.value)}
                >
                  <option value="">{t("Choose one", "Chọn một nhãn")}</option>
                  {edit.stickers.map((item, index) => (
                    <option key={item.id} value={item.id}>
                      {index + 1}. {stickerLabels[item.kind]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {sticker && (
              <>
                <p className="fine-note">
                  {t(
                    "Drag on the preview or adjust position below.",
                    "Kéo trên bản xem trước hoặc chỉnh vị trí bên dưới.",
                  )}
                </p>
                <Range
                  label={t("Sticker size", "Cỡ nhãn")}
                  value={sticker.size}
                  min={0.035}
                  max={0.25}
                  step={0.005}
                  change={(size) => updateSticker(sticker.id, { size })}
                />
                <Range
                  label={t("Rotation", "Góc xoay")}
                  value={sticker.rotation}
                  min={-180}
                  max={180}
                  change={(rotation) => updateSticker(sticker.id, { rotation })}
                />
                <Range
                  label={t("Horizontal position", "Vị trí theo chiều ngang")}
                  value={sticker.x}
                  min={0.04}
                  max={0.96}
                  step={0.01}
                  change={(x) => updateSticker(sticker.id, { x })}
                />
                <Range
                  label={t("Vertical position", "Vị trí theo chiều dọc")}
                  value={sticker.y}
                  min={0.025}
                  max={0.975}
                  step={0.005}
                  change={(y) => updateSticker(sticker.id, { y })}
                />
                <div className="inline-actions">
                  <button
                    className="button secondary small"
                    onClick={() =>
                      update({
                        stickers: [
                          ...edit.stickers.filter(
                            (item) => item.id !== sticker.id,
                          ),
                          sticker,
                        ],
                      })
                    }
                  >
                    <Layers size={15} aria-hidden />
                    {t("Bring to front", "Đưa lên trên")}
                  </button>
                  <button
                    className="button secondary small"
                    onClick={() =>
                      update({
                        stickers: [
                          sticker,
                          ...edit.stickers.filter(
                            (item) => item.id !== sticker.id,
                          ),
                        ],
                      })
                    }
                  >
                    {t("Send to back", "Đưa xuống dưới")}
                  </button>
                  <button
                    className="text-link"
                    onClick={() => {
                      update({
                        stickers: edit.stickers.filter(
                          (item) => item.id !== sticker.id,
                        ),
                      });
                      setSelectedSticker(undefined);
                    }}
                  >
                    {t("Delete sticker", "Xóa nhãn")}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
        {tab === "export" && (
          <div className="editor-fields">
            <h2>{t("Save your print", "Lưu bản in")}</h2>
            <label className="field">
              {t("File format", "Định dạng tệp")}
              <select
                value={format}
                onChange={(event) =>
                  setFormat(event.target.value as typeof format)
                }
              >
                <option value="png">PNG</option>
                <option value="jpg">JPEG</option>
                {photos.length > 1 && (
                  <option value="gif">{t("Animated GIF", "GIF động")}</option>
                )}
              </select>
            </label>
            {format === "jpg" && (
              <Range
                label={t("JPEG quality", "Chất lượng JPEG")}
                value={quality}
                min={0.45}
                max={1}
                step={0.01}
                change={setQuality}
              />
            )}
            {format !== "gif" && (
              <label className="field">
                {t("Output size", "Kích thước đầu ra")}
                <select
                  value={high ? "high" : "standard"}
                  onChange={(event) => setHigh(event.target.value === "high")}
                >
                  <option value="standard">
                    {t("Standard", "Tiêu chuẩn")}
                  </option>
                  <option value="high">
                    {t("High resolution", "Độ phân giải cao")}
                  </option>
                </select>
              </label>
            )}
            {format === "png" && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={transparent}
                  onChange={(event) => setTransparent(event.target.checked)}
                />
                {t("Transparent background", "Nền trong suốt")}
              </label>
            )}
            <button
              className="button secondary"
              onClick={() => void save(true)}
              disabled={busy}
            >
              <Share2 size={17} aria-hidden />
              {shareCopy
                ? t("Open share menu", "Mở trình đơn chia sẻ")
                : t("Share image", "Chia sẻ ảnh")}
            </button>
          </div>
        )}
        <div className="editor-download">
          {tab !== "export" ? (
            <button
              type="button"
              className="button dark"
              onClick={() => setTab("export")}
            >
              <Download size={18} aria-hidden />
              {t("Export photo strip", "Xuất dải ảnh")}
            </button>
          ) : (
            <button
              type="button"
              className="button dark"
              onClick={() => void save(false)}
              disabled={busy}
            >
              <Download size={18} aria-hidden />
              {busy
                ? t("Rendering…", "Đang kết xuất…")
                : t(`Download ${extensionLabel}`, `Tải ${extensionLabel}`)}
            </button>
          )}
          {message === "ready" && (
            <p role="status">
              {t("Your print is ready.", "Bản in đã sẵn sàng.")}
            </p>
          )}
          {message === "export" && (
            <p role="alert" className="notice">
              {t(
                "The image could not be exported. Try standard size or a different format.",
                "Không thể xuất ảnh. Hãy thử kích thước tiêu chuẩn hoặc định dạng khác.",
              )}
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step = 1,
  change,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  change: (value: number) => void;
}) {
  return (
    <label className="range-field">
      <span>
        {label} <span aria-hidden>{Math.round(value * 1000) / 1000}</span>
      </span>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => change(Number(event.target.value))}
      />
    </label>
  );
}
