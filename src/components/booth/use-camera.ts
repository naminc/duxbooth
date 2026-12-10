"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { capturePhoto, stopStream } from "@/lib/photos";

export type CameraIssue = "secure" | "denied" | "missing" | "busy" | "unknown";
type CameraState =
  | { status: "off" | "loading" | "ready" }
  | { status: "error"; issue: CameraIssue };

function cameraIssue(error: unknown): CameraIssue {
  switch (error instanceof DOMException ? error.name : "") {
    case "NotAllowedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "OverconstrainedError":
      return "missing";
    case "NotReadableError":
    case "AbortError":
      return "busy";
    default:
      return "unknown";
  }
}

export function useCamera() {
  const [state, setState] = useState<CameraState>({ status: "off" });
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeId, setActiveId] = useState("");
  const [front, setFront] = useState(true);
  const video = useRef<HTMLVideoElement | null>(null);
  const current = useRef<MediaStream | null>(null);
  const requestId = useRef(0);
  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    video.current = element;
  }, []);
  const takePhoto = useCallback((mirror: boolean) => {
    const element = video.current;
    if (!element) throw new Error("Video unavailable.");
    return capturePhoto(element, mirror);
  }, []);

  const release = useCallback(() => {
    requestId.current++;
    stopStream(current.current);
    current.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);

  const stop = useCallback(() => {
    release();
    setState({ status: "off" });
  }, [release]);

  useEffect(() => {
    const suspend = () => {
      if (document.visibilityState === "hidden") stop();
    };
    addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", suspend);
    return () => {
      removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", suspend);
      release();
    };
  }, [release, stop]);

  const start = useCallback(
    async (facing: "user" | "environment" = "user", deviceId?: string) => {
      release();
      const token = requestId.current;
      if (!isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setState({
          status: "error",
          issue: !isSecureContext ? "secure" : "missing",
        });
        return;
      }
      setState({ status: "loading" });
      setFront(facing === "user");
      let stream: MediaStream | null = null;
      try {
        const videoConstraints: MediaTrackConstraints = {
          width: { ideal: 1920 },
          height: { ideal: 1440 },
          ...(deviceId
            ? { deviceId: { exact: deviceId } }
            : { facingMode: { ideal: facing } }),
        };
        stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });
        const element = video.current;
        if (token !== requestId.current || !element) {
          stopStream(stream);
          return;
        }
        current.current = stream;
        const track = stream.getVideoTracks()[0];
        const settings = track?.getSettings() ?? {};
        setActiveId(settings.deviceId ?? deviceId ?? "");
        if (settings.facingMode)
          setFront(settings.facingMode !== "environment");
        element.srcObject = stream;
        await element.play();
        if (token !== requestId.current) return;
        setState({ status: "ready" });
        track?.addEventListener(
          "ended",
          () => {
            if (token === requestId.current) {
              release();
              setState({ status: "error", issue: "busy" });
            }
          },
          { once: true },
        );
        try {
          const available = await navigator.mediaDevices.enumerateDevices();
          if (token === requestId.current)
            setDevices(
              available.filter((device) => device.kind === "videoinput"),
            );
        } catch {
          /* Preview continues if device enumeration is unavailable. */
        }
      } catch (error) {
        stopStream(stream);
        if (token === requestId.current) {
          release();
          setState({ status: "error", issue: cameraIssue(error) });
        }
      }
    },
    [release],
  );

  return {
    state,
    front,
    devices,
    activeId,
    start,
    stop,
    attachVideo,
    takePhoto,
  };
}
