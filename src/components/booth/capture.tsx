"use client";

import {
  Camera,
  CameraOff,
  CircleHelp,
  ImagePlus,
  Maximize,
  Pause,
  Play,
  RefreshCcw,
  SwitchCamera,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import type { Layout } from "@/lib/catalog";
import type { Photo } from "@/lib/document";
import { filters, filterCss, type Filter } from "@/lib/filters";
import { importPhoto, uploadTypes } from "@/lib/photos";
import { idle, sequenceReducer } from "@/lib/sequence";
import type { Slot } from "@/lib/session";
import { useLanguage } from "../language";
import { Thumb } from "./thumb";
import { useCamera, type CameraIssue } from "./use-camera";

export const cameraMessages: Record<CameraIssue, [string, string]> = {
  secure: [
    "Camera access needs HTTPS or localhost. You can still upload photos.",
    "Máy ảnh cần HTTPS hoặc localhost. Bạn vẫn có thể tải ảnh lên.",
  ],
  denied: [
    "Camera permission was denied. Allow access in your browser settings or upload photos.",
    "Quyền máy ảnh bị từ chối. Hãy cấp quyền trong trình duyệt hoặc tải ảnh lên.",
  ],
  missing: [
    "No available camera was found. You can upload photos instead.",
    "Không tìm thấy máy ảnh. Bạn có thể tải ảnh lên.",
  ],
  busy: [
    "The camera is unavailable or in use. Close other camera apps and try again.",
    "Máy ảnh không khả dụng hoặc đang được dùng. Hãy đóng ứng dụng khác và thử lại.",
  ],
  unknown: [
    "Could not open the camera. Try again or upload photos.",
    "Không thể mở máy ảnh. Hãy thử lại hoặc tải ảnh lên.",
  ],
};

type Props = {
  layout: Layout;
  slots: Slot[];
  retake: number | null;
  filter: Filter;
  setFilter: (value: Filter) => void;
  onPhotos: (photos: Photo[], retake: number | null) => void;
  onReview: () => void;
};

export function Capture({
  layout,
  slots,
  retake,
  filter,
  setFilter,
  onPhotos,
  onReview,
}: Props) {
  const { t } = useLanguage();
  const {
    state: cameraState,
    front,
    devices,
    activeId,
    start: startCamera,
    stop: stopCamera,
    attachVideo,
    takePhoto,
  } = useCamera();
  const [mode, setMode] = useState<"manual" | "auto">("manual");
  const [delay, setDelay] = useState(3);
  const [mirror, setMirror] = useState(false);
  const [mirrorPreview, setMirrorPreview] = useState(true);
  const [sound, setSound] = useState(false);
  const [flash, setFlash] = useState(true);
  const [firing, setFiring] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<
    "upload" | "capture" | "fullscreen" | null
  >(null);
  const [sequence, dispatch] = useReducer(sequenceReducer, idle);
  const stage = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const active = useRef(true);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const lastCapture = useRef(-1);
  const operation = useRef(0);
  const reduced = useReducedMotion();
  const filled = slots.filter(Boolean).length;
  const remaining = retake === null ? slots.length - filled : 1;
  const busy = sequence.status !== "idle";
  const cameraReady = cameraState.status === "ready";
  const cancel = useCallback(() => {
    operation.current++;
    dispatch({ type: "cancel" });
  }, []);

  useEffect(() => {
    if (!cameraReady || remaining) return;
    const transition = setTimeout(stopCamera, 0);
    return () => clearTimeout(transition);
  }, [cameraReady, remaining, stopCamera]);

  useEffect(() => {
    active.current = true;
    const suspend = () => {
      if (document.visibilityState === "hidden") cancel();
    };
    addEventListener("pagehide", cancel);
    document.addEventListener("visibilitychange", suspend);
    return () => {
      active.current = false;
      clearTimeout(flashTimer.current);
      if (audio.current) {
        void audio.current.close().catch(() => {});
        audio.current = null;
      }
      removeEventListener("pagehide", cancel);
      document.removeEventListener("visibilitychange", suspend);
    };
  }, [cancel]);

  const start = useCallback(() => {
    if (!cameraReady || busy || uploading || !remaining) return;
    setNotice(null);
    if (sound) {
      const Audio =
        window.AudioContext ??
        (window as typeof window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      try {
        if (Audio) {
          audio.current ??= new Audio();
          void audio.current.resume().catch(() => {});
        }
      } catch {
        /* Camera capture remains available without sound. */
      }
    }
    dispatch({ type: "start", seconds: delay });
  }, [busy, cameraReady, delay, remaining, sound, uploading]);

  useEffect(() => {
    function shortcuts(event: KeyboardEvent) {
      if (event.key === "Escape") {
        cancel();
        return;
      }
      const target = event.target;
      if (
        event.repeat ||
        event.code !== "Space" ||
        !(target instanceof HTMLElement) ||
        target.closest(
          "input,button,a,select,textarea,summary,[contenteditable]",
        )
      )
        return;
      if (cameraReady && !busy && !uploading && remaining) {
        event.preventDefault();
        start();
      }
    }
    addEventListener("keydown", shortcuts);
    return () => removeEventListener("keydown", shortcuts);
  }, [busy, cameraReady, cancel, remaining, start, uploading]);

  useEffect(() => {
    if (sequence.status !== "running") return;
    const timer = setTimeout(
      () => dispatch({ type: "tick", token: sequence.token }),
      1000,
    );
    return () => clearTimeout(timer);
  }, [sequence]);

  useEffect(() => {
    if (
      sequence.status !== "shooting" ||
      lastCapture.current === sequence.token
    )
      return;
    lastCapture.current = sequence.token;
    const request = operation.current;
    async function shoot() {
      try {
        if (!cameraReady) throw new Error("Video unavailable.");
        if (flash && !reduced) {
          setFiring(true);
          flashTimer.current = setTimeout(() => setFiring(false), 120);
        }
        if (sound && audio.current?.state === "running")
          playShutter(audio.current);
        const photo = await takePhoto(mirror);
        if (!active.current || request !== operation.current) return;
        onPhotos([photo], retake);
        dispatch({ type: "done", token: sequence.token });
        if (mode === "auto" && remaining > 1)
          dispatch({ type: "start", seconds: delay });
      } catch {
        if (!active.current || request !== operation.current) return;
        setNotice("capture");
        dispatch({ type: "done", token: sequence.token });
      }
    }
    // Let the countdown overlay clear before painting the flash and encoding.
    void Promise.resolve().then(shoot);
  }, [
    cameraReady,
    delay,
    flash,
    mirror,
    mode,
    onPhotos,
    reduced,
    remaining,
    retake,
    sequence,
    sound,
    takePhoto,
  ]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).slice(0, remaining);
    event.target.value = "";
    if (!files.length || busy || uploading) return;
    const request = ++operation.current;
    setUploading(true);
    setNotice(null);
    const results: Photo[] = [];
    let failed = false;
    for (const file of files) {
      if (!active.current || request !== operation.current) break;
      try {
        results.push(await importPhoto(file));
      } catch {
        failed = true;
      }
    }
    if (!active.current) return;
    setUploading(false);
    if (request !== operation.current) return;
    if (failed) setNotice("upload");
    if (results.length) onPhotos(results, retake);
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (stage.current?.requestFullscreen)
        await stage.current.requestFullscreen();
      else setNotice("fullscreen");
    } catch {
      setNotice("fullscreen");
    }
  }

  return (
    <div className="capture-grid">
      <div>
        <div
          className="camera-stage"
          ref={stage}
          style={
            {
              "--camera-ratio": layout.cell[0] / layout.cell[1],
            } as React.CSSProperties
          }
        >
          <video
            ref={attachVideo}
            muted
            playsInline
            autoPlay
            className={cameraReady ? "" : "video-hidden"}
            style={{
              transform: front && mirrorPreview ? "scaleX(-1)" : undefined,
              filter: filterCss(filter),
            }}
            aria-label={t("Live camera preview", "Xem trước máy ảnh")}
          />
          {!cameraReady && (
            <div className="camera-placeholder">
              {cameraState.status === "error" ? (
                <CameraOff size={42} strokeWidth={1.3} aria-hidden />
              ) : (
                <Camera size={42} strokeWidth={1.3} aria-hidden />
              )}
              <h2>
                {cameraState.status === "loading"
                  ? t("Opening camera…", "Đang mở máy ảnh…")
                  : t("Camera preview", "Xem trước máy ảnh")}
              </h2>
              {cameraState.status === "error" && (
                <p role="alert">{t(...cameraMessages[cameraState.issue])}</p>
              )}
              {cameraState.status === "off" && (
                <p>
                  {remaining
                    ? t(
                        "Turn on your camera when you’re ready.",
                        "Bật máy ảnh khi bạn đã sẵn sàng.",
                      )
                    : t(
                        "All photos are ready to review.",
                        "Mọi ảnh đã sẵn sàng để xem lại.",
                      )}
                </p>
              )}
              {cameraState.status !== "loading" && remaining > 0 && (
                <button
                  className="button light"
                  onClick={() => void startCamera()}
                >
                  <Camera size={17} aria-hidden />
                  {cameraState.status === "error"
                    ? t("Try camera again", "Thử lại máy ảnh")
                    : t("Enable camera", "Bật máy ảnh")}
                </button>
              )}
            </div>
          )}
          <AnimatePresence>
            {(sequence.status === "running" ||
              sequence.status === "paused") && (
              <motion.div
                key={sequence.seconds}
                className="countdown"
                initial={{ opacity: 0.3, scale: reduced ? 1 : 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                aria-hidden
              >
                {sequence.seconds}
              </motion.div>
            )}
          </AnimatePresence>
          {firing && <div className="shutter" aria-hidden />}
          {cameraReady && (
            <div className="video-tools">
              <button
                className="icon-button"
                onClick={() => void toggleFullscreen()}
                title={t("Fullscreen", "Toàn màn hình")}
                aria-label={t("Fullscreen", "Toàn màn hình")}
              >
                <Maximize size={19} />
              </button>
              {busy ? (
                <button
                  className="icon-button"
                  onClick={cancel}
                  title={t("Cancel countdown", "Hủy đếm ngược")}
                  aria-label={t("Cancel countdown", "Hủy đếm ngược")}
                >
                  <X size={19} />
                </button>
              ) : (
                <button
                  className="icon-button"
                  onClick={start}
                  disabled={uploading || !remaining}
                  title={t("Take photo", "Chụp ảnh")}
                  aria-label={t(
                    "Capture from preview",
                    "Chụp từ cửa sổ xem trước",
                  )}
                >
                  <Camera size={19} />
                </button>
              )}
            </div>
          )}
        </div>
        <div className="capture-progress" aria-live="polite">
          <p>
            {retake === null
              ? t(
                  `${filled} of ${slots.length} photos`,
                  `${filled}/${slots.length} ảnh`,
                )
              : t(
                  `Retaking photo ${retake + 1}`,
                  `Đang chụp lại ảnh ${retake + 1}`,
                )}
          </p>
          <span className="sr-only">
            {sequence.status === "running"
              ? t(
                  `Photo in ${sequence.seconds}`,
                  `Chụp sau ${sequence.seconds} giây`,
                )
              : sequence.status === "paused"
                ? t("Countdown paused", "Đã tạm dừng đếm ngược")
                : ""}
          </span>
          <div className="capture-thumbs">
            {slots.map((photo, index) => (
              <div className="capture-thumb" key={index}>
                <Thumb
                  photo={photo}
                  alt={t(`Photo ${index + 1}`, `Ảnh ${index + 1}`)}
                />
                {!photo && <span>{index + 1}</span>}
              </div>
            ))}
          </div>
        </div>
      </div>
      <aside className="control-panel">
        <h2>{t("Capture settings", "Cài đặt chụp")}</h2>
        <div className="field">
          <span id="capture-mode">{t("Mode", "Chế độ")}</span>
          <div
            className="segmented"
            role="group"
            aria-labelledby="capture-mode"
          >
            <button
              type="button"
              aria-pressed={mode === "manual"}
              disabled={busy}
              onClick={() => setMode("manual")}
            >
              {t("Manual", "Thủ công")}
            </button>
            <button
              type="button"
              aria-pressed={mode === "auto"}
              disabled={busy}
              onClick={() => setMode("auto")}
            >
              {t("Automatic", "Tự động")}
            </button>
          </div>
        </div>
        <label className="field">
          {t("Countdown", "Đếm ngược")}
          <select
            value={delay}
            disabled={busy}
            onChange={(event) => setDelay(Number(event.target.value))}
          >
            {[3, 5, 10].map((seconds) => (
              <option key={seconds} value={seconds}>
                {t(`${seconds} seconds`, `${seconds} giây`)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {t("Preview filter", "Bộ lọc xem trước")}
          <select
            value={filter}
            disabled={busy}
            onChange={(event) => setFilter(event.target.value as Filter)}
          >
            {filters.map((item) => (
              <option key={item.id} value={item.id}>
                {t(item.label, item.vi)}
              </option>
            ))}
          </select>
        </label>
        <details className="compact-details">
          <summary>{t("Camera options", "Tùy chọn máy ảnh")}</summary>
          {cameraReady && (
            <button
              className="button secondary small"
              disabled={busy || uploading}
              onClick={() => void startCamera(front ? "environment" : "user")}
            >
              <SwitchCamera size={17} aria-hidden />
              {t("Switch camera", "Đổi máy ảnh")}
            </button>
          )}
          {cameraReady && devices.length > 1 && (
            <label className="field">
              {t("Camera device", "Thiết bị máy ảnh")}
              <select
                value={activeId}
                disabled={busy}
                onChange={(event) =>
                  void startCamera(
                    front ? "user" : "environment",
                    event.target.value,
                  )
                }
              >
                {!devices.some(({ deviceId }) => deviceId === activeId) && (
                  <option value="">
                    {t("Default camera", "Máy ảnh mặc định")}
                  </option>
                )}
                {devices.map((device, index) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label ||
                      t(`Camera ${index + 1}`, `Máy ảnh ${index + 1}`)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="check">
            <input
              type="checkbox"
              checked={mirrorPreview}
              disabled={busy}
              onChange={(event) => setMirrorPreview(event.target.checked)}
            />
            {t("Mirror selfie preview", "Lật xem trước selfie")}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={mirror}
              disabled={busy}
              onChange={(event) => setMirror(event.target.checked)}
            />
            {t("Mirror saved camera photos", "Lật ảnh đã chụp")}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={sound}
              disabled={busy}
              onChange={(event) => setSound(event.target.checked)}
            />
            {t("Shutter sound", "Âm thanh chụp")}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={flash}
              disabled={busy}
              onChange={(event) => setFlash(event.target.checked)}
            />
            {t("Visual shutter", "Hiệu ứng chụp")}
          </label>
          {cameraReady && (
            <button
              className="text-link"
              onClick={() => {
                cancel();
                stopCamera();
              }}
            >
              {t("Turn off camera", "Tắt máy ảnh")}
            </button>
          )}
        </details>
        <div className="panel-actions">
          {busy ? (
            <div className="inline-actions">
              <button
                className="button dark"
                disabled={sequence.status === "shooting"}
                onClick={() =>
                  dispatch({
                    type: sequence.status === "paused" ? "resume" : "pause",
                  })
                }
              >
                {sequence.status === "paused" ? (
                  <Play size={17} aria-hidden />
                ) : (
                  <Pause size={17} aria-hidden />
                )}
                {sequence.status === "paused"
                  ? t("Resume", "Tiếp tục")
                  : t("Pause", "Tạm dừng")}
              </button>
              <button className="button secondary" onClick={cancel}>
                <X size={17} aria-hidden />
                {t("Cancel", "Hủy")}
              </button>
            </div>
          ) : (
            cameraReady &&
            remaining > 0 && (
              <button
                className="button dark"
                onClick={start}
                disabled={uploading}
              >
                <Camera size={18} aria-hidden />
                {mode === "auto" && retake === null
                  ? t("Start sequence", "Bắt đầu chụp liên tiếp")
                  : t("Take photo", "Chụp ảnh")}
              </button>
            )
          )}
          <button
            className="button secondary"
            disabled={busy || uploading || !remaining}
            onClick={() => fileInput.current?.click()}
          >
            <ImagePlus size={18} aria-hidden />
            {uploading
              ? t("Opening images…", "Đang mở ảnh…")
              : t("Upload photos", "Tải ảnh lên")}
          </button>
          <input
            ref={fileInput}
            className="sr-only"
            tabIndex={-1}
            type="file"
            accept={uploadTypes}
            multiple={retake === null}
            aria-label={t("Upload photos", "Tải ảnh lên")}
            onChange={(event) => void upload(event)}
          />
          {filled === slots.length && (
            <button
              className="button dark"
              disabled={busy || uploading}
              onClick={onReview}
            >
              <RefreshCcw size={17} aria-hidden />
              {t("Review photos", "Xem lại ảnh")}
            </button>
          )}
        </div>
        {notice && (
          <p className="notice" role="alert">
            {notice === "upload"
              ? t(
                  "Some images could not be opened. Use supported images under 30 MB.",
                  "Không mở được một số ảnh. Hãy dùng ảnh được hỗ trợ dưới 30 MB.",
                )
              : notice === "capture"
                ? t(
                    "The camera frame could not be captured. Try again.",
                    "Không chụp được khung hình. Hãy thử lại.",
                  )
                : t(
                    "Fullscreen is unavailable in this browser.",
                    "Trình duyệt này không hỗ trợ toàn màn hình.",
                  )}
          </p>
        )}
        <p className="fine-note">
          <CircleHelp size={15} aria-hidden />
          {t(
            "Press Space to capture or Esc to cancel.",
            "Nhấn Space để chụp hoặc Esc để hủy.",
          )}
        </p>
      </aside>
    </div>
  );
}

function playShutter(context: AudioContext) {
  const signal = context.createOscillator();
  const volume = context.createGain();
  const now = context.currentTime;
  signal.type = "triangle";
  signal.frequency.setValueAtTime(385, now);
  signal.frequency.exponentialRampToValueAtTime(95, now + 0.075);
  volume.gain.setValueAtTime(0.075, now);
  volume.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  signal.connect(volume).connect(context.destination);
  signal.start(now);
  signal.stop(now + 0.085);
}
