import { describe, expect, it, vi } from "vitest";
import { count, frames, geometry, layouts } from "../../src/lib/catalog";
import {
  applyFrame,
  filename,
  freshHistory,
  historyReducer,
  initialEdit,
} from "../../src/lib/document";
import { applyColor, filterCss, filters, neutral } from "../../src/lib/filters";
import { crop, stopStream } from "../../src/lib/photos";
import { idle, sequenceReducer } from "../../src/lib/sequence";

describe("registries", () => {
  it("defines each supported layout with cells contained in its print", () => {
    expect(layouts.map(count)).toEqual([2, 3, 4, 4, 6, 8, 1, 1]);
    expect(new Set(layouts.map(({ id }) => id)).size).toBe(layouts.length);
    for (const layout of layouts) {
      const { cells, width, height, footerY } = geometry(layout);
      expect(cells).toHaveLength(count(layout));
      expect(footerY).toBeLessThan(height);
      for (const { x, y, w, h } of cells) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x + w).toBeLessThan(width);
        expect(y + h).toBeLessThan(footerY);
      }
    }
  });

  it("applies all frames without changing photo order or opting into branding", () => {
    expect(frames).toHaveLength(11);
    const edit = { ...initialEdit(layouts[0], []), order: ["a", "b"] };
    for (const frame of frames) {
      const result = applyFrame(edit, frame);
      expect(result.order).toEqual(["a", "b"]);
      expect(result.frameId).toBe(frame.id);
      expect(result.background).toBe(frame.background);
      expect(result.branding).toBe(false);
    }
  });
});

describe("capture and image processing", () => {
  it("ignores duplicate starts, pauses, then invalidates stale countdown callbacks", () => {
    const started = sequenceReducer(idle, { type: "start", seconds: 3 });
    expect(sequenceReducer(started, { type: "start", seconds: 10 })).toBe(
      started,
    );
    const paused = sequenceReducer(started, { type: "pause" });
    expect(
      sequenceReducer(paused, { type: "tick", token: started.token }),
    ).toBe(paused);
    const resumed = sequenceReducer(paused, { type: "resume" });
    const canceled = sequenceReducer(resumed, { type: "cancel" });
    const next = sequenceReducer(canceled, { type: "start", seconds: 1 });
    expect(sequenceReducer(next, { type: "tick", token: started.token })).toBe(
      next,
    );
    const shot = sequenceReducer(next, { type: "tick", token: next.token });
    expect(shot.status).toBe("shooting");
    expect(
      sequenceReducer(shot, { type: "done", token: next.token }).status,
    ).toBe("idle");
  });

  it("stops every media track", () => {
    const stop = vi.fn();
    stopStream({
      getTracks: () => [{ stop }, { stop }],
    } as unknown as MediaStream);
    expect(stop).toHaveBeenCalledTimes(2);
    expect(() => stopStream(null)).not.toThrow();
  });

  it("crops without stretching and lets zoomed photos move to either edge", () => {
    expect(crop(1200, 800, 400, 400)).toEqual({ x: 200, y: 0, w: 800, h: 800 });
    expect(crop(1200, 800, 400, 400, 2, 1, -1)).toEqual({
      x: 800,
      y: 0,
      w: 400,
      h: 400,
    });
    expect(crop(800, 1200, 400, 400)).toEqual({ x: 0, y: 200, w: 800, h: 800 });
  });

  it("uses deterministic fallback color transforms and leaves alpha intact", () => {
    expect(filters).toHaveLength(12);
    const color = new Uint8ClampedArray([255, 0, 0, 180]);
    expect(filterCss("original", neutral)).toBe("none");
    applyColor(color, "grayscale(1)");
    expect([...color]).toEqual([54, 54, 54, 180]);
    applyColor(color, "brightness(2)");
    expect([...color]).toEqual([108, 108, 108, 180]);
  });
});

describe("document history and export names", () => {
  it("undoes, redoes, and discards the redo branch upon a new edit", () => {
    const original = freshHistory("cream");
    const changed = historyReducer(original, {
      type: "set",
      update: () => "pink",
    });
    const undone = historyReducer(changed, { type: "undo" });
    expect(undone.present).toBe("cream");
    expect(historyReducer(undone, { type: "redo" }).present).toBe("pink");
    const newEdit = historyReducer(undone, {
      type: "set",
      update: () => "sage",
    });
    expect(newEdit.future).toEqual([]);
  });

  it("formats export names using local calendar date and time", () => {
    expect(filename(new Date(2026, 0, 2, 3, 4, 5), "png")).toBe(
      "duxbooth-20260102-030405.png",
    );
    expect(filename(new Date(2026, 11, 25, 18, 34, 0), "jpg")).toBe(
      "duxbooth-20261225-183400.jpg",
    );
  });
});
