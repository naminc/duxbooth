import { encodeAnimation, type Animation } from "./gif-encode";

self.onmessage = ({ data }: MessageEvent<Animation>) => {
  try {
    self.postMessage(encodeAnimation(data));
  } catch (error) {
    self.postMessage(
      error instanceof Error ? error.message : "GIF export failed.",
    );
  }
};
