"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Camera,
  Check,
  ChevronLeft,
  Download,
  ImagePlus,
  LayoutGrid,
  LockKeyhole,
  Palette,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { count, frames, getLayout, layouts } from "@/lib/catalog";
import { applyFrame, initialEdit, type Edit, type Photo } from "@/lib/document";
import type { Filter } from "@/lib/filters";
import { importPhoto, uploadTypes } from "@/lib/photos";
import {
  deleteSession,
  getMemorySession,
  readSession,
  recoveryKey,
  saveSession,
  setMemorySession,
  type Session,
  type Step,
} from "@/lib/session";
import { useLanguage } from "../language";
import { LayoutSketch } from "../marketing";
import { Capture } from "./capture";
import { Thumb } from "./thumb";

const Editor = dynamic(() => import("./editor"), {
  ssr: false,
  loading: () => <EditorLoading />,
});
function EditorLoading() {
  const { t } = useLanguage();
  return (
    <p role="status">{t("Opening the editor…", "Đang mở trình chỉnh sửa…")}</p>
  );
}

const order: Step[] = ["layout", "capture", "review", "edit"];
const name = {
  layout: ["Layout", "Bố cục"],
  capture: ["Capture", "Chụp"],
  review: ["Review", "Xem lại"],
  edit: ["Edit & export", "Chỉnh và xuất"],
} as const;
const icons = [LayoutGrid, Camera, Check, Palette];
const blank = (): Session => ({
  step: "layout",
  layoutId: "four",
  frameId: "classic",
  slots: [],
  date: Date.now(),
});

export function Studio() {
  const { t } = useLanguage();
  const [session, setSession] = useState(blank);
  const [retake, setRetake] = useState<number | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [storageIssue, setStorageIssue] = useState(false);
  const [status, setStatus] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState(false);
  const restoreGeneration = useRef(0);
  const replaceTarget = useRef(0);
  const replaceInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef<Step>("layout");
  const layout = getLayout(session.layoutId);
  const photos = useMemo(
    () => session.slots.filter((photo): photo is Photo => photo !== null),
    [session.slots],
  );
  const filter: Filter = session.edit?.filter ?? session.filter ?? "original";
  const complete = photos.length === count(layout);
  const currentIndex = order.indexOf(session.step);

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams(location.search);
    const requestedLayout = layouts.find(
      (item) => item.id === query.get("layout"),
    );
    const requestedFrame = frames.find(
      (item) => item.id === query.get("frame"),
    );
    const currentRestore = restoreGeneration.current;
    async function restore() {
      let saved = getMemorySession();
      try {
        if (localStorage.getItem(recoveryKey) === "yes") {
          saved ??= await readSession();
          if (!active || currentRestore !== restoreGeneration.current) return;
          setRecovery(true);
        }
      } catch {
        if (active) setStorageIssue(true);
      }
      if (!active || currentRestore !== restoreGeneration.current) return;
      const next = saved ? { ...saved } : blank();
      if (
        requestedLayout &&
        requestedLayout.id !== next.layoutId &&
        !next.slots.some(Boolean)
      ) {
        next.layoutId = requestedLayout.id;
        next.slots = [];
        next.step = "layout";
      }
      if (requestedFrame && requestedFrame.id !== next.frameId) {
        next.frameId = requestedFrame.id;
        if (next.edit) next.edit = applyFrame(next.edit, requestedFrame);
      }
      setSession(next);
      setLoaded(true);
    }
    void Promise.resolve().then(restore);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    setMemorySession(session);
    if (recovery && session.slots.some(Boolean))
      void saveSession(session).catch(() => setStorageIssue(true));
  }, [loaded, recovery, session]);

  const hasPhotos = photos.length > 0;
  useEffect(() => {
    if (!hasPhotos || recovery) return;
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    addEventListener("beforeunload", guard);
    return () => removeEventListener("beforeunload", guard);
  }, [hasPhotos, recovery]);

  useEffect(() => {
    if (previousStep.current !== session.step) {
      previousStep.current = session.step;
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
    }
  }, [session.step]);

  const editChanged = useCallback((edit: Edit) => {
    setSession((current) =>
      current.edit === edit
        ? current
        : { ...current, frameId: edit.frameId, edit },
    );
  }, []);

  const receivePhotos = useCallback((items: Photo[], target: number | null) => {
    setSession((current) => {
      const slots = [...current.slots];
      if (target !== null) {
        if (!items[0] || target >= slots.length) return current;
        slots[target] = { ...items[0], id: slots[target]?.id ?? items[0].id };
        return { ...current, slots, step: "review" };
      }
      for (const photo of items) {
        const index = slots.indexOf(null);
        if (index < 0) break;
        slots[index] = photo;
      }
      return { ...current, slots };
    });
    if (target !== null) setRetake(null);
  }, []);

  function selectLayout(id: string) {
    if (id === session.layoutId) return;
    const size = count(getLayout(id));
    const existing = session.slots.filter(
      (slot): slot is Photo => slot !== null,
    );
    if (
      existing.length > size &&
      !window.confirm(
        t(
          "This layout has fewer spaces. Use it and remove the extra photos?",
          "Bố cục này có ít chỗ hơn. Đổi bố cục và bỏ ảnh dư?",
        ),
      )
    )
      return;
    setSession((current) => ({
      ...current,
      layoutId: id,
      edit: undefined,
      slots: Array.from(
        { length: size },
        (_, index) => existing[index] ?? null,
      ),
    }));
    setRetake(null);
  }

  function selectFrame(frameId: string) {
    const frame = frames.find((item) => item.id === frameId);
    if (!frame) return;
    setSession((current) =>
      current.frameId === frameId
        ? current
        : {
            ...current,
            frameId,
            edit: current.edit ? applyFrame(current.edit, frame) : undefined,
          },
    );
  }

  function goTo(step: Step) {
    setRetake(null);
    if (step === "capture") {
      setSession((current) => ({
        ...current,
        step,
        slots: Array.from(
          { length: count(getLayout(current.layoutId)) },
          (_, index) => current.slots[index] ?? null,
        ),
      }));
    } else if (step === "edit") {
      setSession((current) => {
        const chosen =
          frames.find((frame) => frame.id === current.frameId) ?? frames[0];
        const edit = current.edit ?? {
          ...initialEdit(
            getLayout(current.layoutId),
            current.slots.filter((photo): photo is Photo => !!photo),
            chosen,
          ),
          filter,
        };
        return { ...current, step, edit };
      });
    } else {
      setSession((current) => ({ ...current, step }));
    }
  }

  function setRecoveryEnabled(checked: boolean) {
    restoreGeneration.current++;
    try {
      if (checked) localStorage.setItem(recoveryKey, "yes");
      else localStorage.removeItem(recoveryKey);
      setStorageIssue(false);
      setRecovery(checked);
      if (!checked) void deleteSession().catch(() => setStorageIssue(true));
    } catch {
      setStorageIssue(true);
    }
  }

  function restart() {
    if (
      hasPhotos &&
      !window.confirm(
        t(
          "Delete this session and all its photos?",
          "Xóa phiên này và toàn bộ ảnh?",
        ),
      )
    )
      return;
    restoreGeneration.current++;
    setRetake(null);
    setSession(blank());
    setStatus(t("Session deleted.", "Đã xóa phiên."));
    if (recovery) void deleteSession().catch(() => setStorageIssue(true));
  }

  async function replace(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || reviewBusy) return;
    const target = replaceTarget.current;
    const generation = restoreGeneration.current;
    setReviewBusy(true);
    setReviewError(false);
    try {
      const photo = await importPhoto(file);
      if (generation === restoreGeneration.current)
        receivePhotos([photo], target);
    } catch {
      setReviewError(true);
    } finally {
      setReviewBusy(false);
    }
  }

  function retakePhoto(index: number) {
    setRetake(index);
    setSession((current) => ({ ...current, step: "capture" }));
  }

  const titles: Record<Step, string> = {
    layout: t("Choose a layout.", "Chọn bố cục."),
    capture: t("Strike a pose.", "Tạo dáng nào."),
    review: t("Take a look.", "Xem lại ảnh."),
    edit: t("Make it yours.", "Chỉnh theo ý bạn."),
  };

  return (
    <section className="container studio">
      <div className="studio-header">
        <p className="eyebrow">
          <Camera size={16} aria-hidden />
          {t("The photobooth", "Buồng chụp ảnh")}
        </p>
        <h1 tabIndex={-1} ref={heading}>
          {titles[session.step]}
        </h1>
        <nav
          className="progress-steps"
          aria-label={t("Session steps", "Các bước chụp")}
        >
          {order.map((step, index) => {
            const Icon = icons[index];
            return (
              <button
                type="button"
                key={step}
                aria-current={step === session.step ? "step" : undefined}
                disabled={
                  !loaded ||
                  reviewBusy ||
                  (index > currentIndex &&
                    !(complete && (step === "review" || step === "edit"))) ||
                  (step === "edit" && !complete)
                }
                onClick={() => {
                  if (step !== session.step) goTo(step);
                }}
              >
                <Icon size={17} aria-hidden />
                {t(name[step][0], name[step][1])}
              </button>
            );
          })}
        </nav>
      </div>
      {!loaded ? (
        <p role="status">{t("Opening the booth…", "Đang mở booth…")}</p>
      ) : (
        <>
          {session.step === "layout" && (
            <div className="layout-select-grid">
              <div>
                <p className="studio-intro">
                  {t(
                    "Pick how many memories you want in one print.",
                    "Chọn số ảnh bạn muốn trên một bản in.",
                  )}
                </p>
                <div
                  className="layout-grid"
                  aria-label={t("Layouts", "Bố cục")}
                >
                  {layouts.map((item) => (
                    <button
                      type="button"
                      className="layout-tile"
                      aria-pressed={layout.id === item.id}
                      key={item.id}
                      onClick={() => selectLayout(item.id)}
                    >
                      <LayoutSketch layout={item} />
                      <strong>{t(item.name, item.vi)}</strong>
                      <span>{t(...item.description)}</span>
                    </button>
                  ))}
                </div>
              </div>
              <aside className="control-panel layout-panel">
                <h2>{t("Your print", "Bản in của bạn")}</h2>
                <p>
                  {t(layout.name, layout.vi)} ·{" "}
                  {t(`${count(layout)} photos`, `${count(layout)} ảnh`)}
                </p>
                <label className="field">
                  {t("Frame", "Khung ảnh")}
                  <select
                    value={session.frameId}
                    onChange={(event) => selectFrame(event.target.value)}
                  >
                    {frames.map((frame) => (
                      <option key={frame.id} value={frame.id}>
                        {t(frame.name, frame.vi)}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="button dark" onClick={() => goTo("capture")}>
                  <Camera size={18} aria-hidden />
                  {t("Continue to capture", "Tiếp tục chụp ảnh")}
                </button>
              </aside>
            </div>
          )}
          {session.step === "capture" && (
            <Capture
              layout={layout}
              slots={session.slots}
              retake={retake}
              filter={filter}
              setFilter={(value) => {
                setSession((current) => ({
                  ...current,
                  filter: value,
                  edit: current.edit
                    ? { ...current.edit, filter: value }
                    : undefined,
                }));
              }}
              onPhotos={receivePhotos}
              onReview={() => goTo("review")}
            />
          )}
          {session.step === "review" && (
            <>
              <p className="studio-intro">
                {t(
                  "Retake or replace any photo before you start editing.",
                  "Chụp lại hoặc thay ảnh bất kỳ trước khi chỉnh sửa.",
                )}
              </p>
              <div className="review-grid">
                {session.slots.map((photo, index) => (
                  <article className="review-card" key={index}>
                    <div
                      className="review-photo"
                      style={{ aspectRatio: layout.cell.join("/") }}
                    >
                      <Thumb
                        photo={photo}
                        alt={t(`Photo ${index + 1}`, `Ảnh ${index + 1}`)}
                        filter={filter}
                      />
                    </div>
                    <h2>{t(`Photo ${index + 1}`, `Ảnh ${index + 1}`)}</h2>
                    <div className="inline-actions">
                      <button
                        type="button"
                        className="button secondary small"
                        disabled={reviewBusy}
                        onClick={() => retakePhoto(index)}
                      >
                        <RotateCcw size={15} aria-hidden />
                        {t("Retake", "Chụp lại")}
                        <span className="sr-only"> {index + 1}</span>
                      </button>
                      <button
                        type="button"
                        className="button secondary small"
                        disabled={reviewBusy}
                        onClick={() => {
                          replaceTarget.current = index;
                          replaceInput.current?.click();
                        }}
                      >
                        <ImagePlus size={15} aria-hidden />
                        {t("Replace", "Thay ảnh")}
                        <span className="sr-only"> {index + 1}</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              <input
                type="file"
                className="sr-only"
                tabIndex={-1}
                accept={uploadTypes}
                ref={replaceInput}
                onChange={(event) => void replace(event)}
                aria-label={t("Replace photo", "Thay ảnh")}
              />
              {reviewError && (
                <p role="alert" className="notice">
                  {t(
                    "This image could not be opened. Choose a supported image under 30 MB.",
                    "Không mở được ảnh. Hãy chọn ảnh được hỗ trợ dưới 30 MB.",
                  )}
                </p>
              )}
              {reviewBusy && (
                <p role="status">{t("Opening your photo…", "Đang mở ảnh…")}</p>
              )}
              <div className="review-actions">
                <button
                  className="button secondary"
                  disabled={reviewBusy}
                  onClick={() => goTo("capture")}
                >
                  <ChevronLeft size={17} aria-hidden />
                  {t("Back to capture", "Về bước chụp")}
                </button>
                <button
                  className="button dark"
                  disabled={reviewBusy || !complete}
                  onClick={() => goTo("edit")}
                >
                  <Palette size={17} aria-hidden />
                  {t("Customize print", "Chỉnh bản in")}
                </button>
              </div>
            </>
          )}
          {session.step === "edit" && session.edit && (
            <Editor
              layout={layout}
              photos={photos}
              initial={session.edit}
              date={session.date}
              onChange={editChanged}
              onReview={() => goTo("review")}
            />
          )}
          <div className="studio-storage">
            <label className="check">
              <input
                type="checkbox"
                checked={recovery}
                onChange={(event) => setRecoveryEnabled(event.target.checked)}
              />
              <LockKeyhole size={16} aria-hidden />
              {t(
                "Recover this session on this device",
                "Khôi phục phiên trên thiết bị này",
              )}
            </label>
            <button type="button" className="text-link" onClick={restart}>
              <Trash2 size={16} aria-hidden />
              {t("Delete session", "Xóa phiên")}
            </button>
            <Link href="/privacy/" className="text-link">
              {t("Privacy", "Quyền riêng tư")}
            </Link>
          </div>
          <p className="sr-only" role="status">
            {status}
          </p>
          {storageIssue && (
            <p role="alert" className="notice">
              {t(
                "Local session storage is unavailable. Download your photos before closing the page.",
                "Không lưu được phiên trên thiết bị. Hãy tải ảnh xuống trước khi đóng trang.",
              )}
            </p>
          )}
          {session.step === "layout" && (
            <p className="fine-note">
              <Download size={16} aria-hidden />
              {t(
                "PNG and JPEG downloads are free.",
                "Tải PNG và JPEG miễn phí.",
              )}
            </p>
          )}
        </>
      )}
    </section>
  );
}
