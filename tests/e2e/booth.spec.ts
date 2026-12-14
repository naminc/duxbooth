import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import path from "node:path";

const photo = path.join(process.cwd(), "tests", "fixtures", "synthetic.png");

test.beforeEach(async ({ context }) => {
  // Tests must not send synthetic visits to the production GA property.
  await context.route("https://www.googletagmanager.com/gtm.js?*", (route) =>
    route.fulfill({ contentType: "application/javascript", body: "" }),
  );
});

async function enter(page: Page, layout = "polaroid") {
  await page.goto(`/booth/?layout=${layout}`);
  await page.getByRole("button", { name: "Continue to capture" }).click();
}

async function upload(page: Page, files = [photo]) {
  await page
    .locator('input[type="file"][aria-label="Upload photos"]')
    .setInputFiles(files);
}

async function edit(page: Page) {
  await page.getByRole("button", { name: "Review photos" }).click();
  await page.getByRole("button", { name: "Customize print" }).click();
  await expect(
    page.getByRole("img", { name: "Live photo strip preview" }),
  ).toBeVisible();
}

test("home, gallery, language, and keyboard navigation fit the viewport", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(page).toHaveTitle("DuxBooth — Free Online Photobooth");
  const footer = page.getByRole("contentinfo");
  await expect(
    footer.getByRole("link", { name: "naminc", exact: true }),
  ).toHaveAttribute("href", "https://naminc.dev");
  const skip = page.getByRole("link", { name: "Skip to content" });
  if (info.project.name === "webkit") await skip.focus();
  else await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "Explore frames" }).click();
  await page
    .getByRole("searchbox", { name: "Find a frame" })
    .fill("Midnight Film");
  await expect(page.getByRole("link", { name: /Midnight Film/ })).toHaveCount(
    1,
  );
  await expect(page.getByRole("link", { name: /Sunday Paper/ })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Language" }).selectOption("vi");
  await expect(
    page.getByRole("heading", { name: "Tìm khung ảnh của bạn." }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(footer).toContainText("Được duy trì bởi naminc.");
});

test.describe("analytics", () => {
  test.use({ serviceWorkers: "block" });

  test("Google Analytics loads by default and honors opt-out", async ({
    context,
    page,
  }) => {
    const tagRequests: string[] = [];
    await context.route(
      "https://www.googletagmanager.com/gtm.js?*",
      async (route) => {
        tagRequests.push(
          new URL(route.request().url()).searchParams.get("id") ?? "",
        );
        await route.fulfill({
          contentType: "application/javascript",
          body: "",
        });
      },
    );

    const disabled = () =>
      page.evaluate(() => Reflect.get(window, "ga-disable-G-XEKPJ02578"));
    const preference = page.getByRole("checkbox", {
      name: "Allow Google Analytics",
    });

    await page.goto("/privacy/");
    await expect(preference).toBeChecked();
    await expect.poll(() => tagRequests).toEqual(["GTM-MDDBLSKH"]);
    await expect.poll(disabled).toBe(false);

    await preference.uncheck();
    await expect.poll(disabled).toBe(true);
    await page.reload();
    await expect(preference).not.toBeChecked();
    await expect.poll(disabled).toBe(true);
    expect(tagRequests).toHaveLength(1);

    await preference.check();
    await expect.poll(() => tagRequests).toHaveLength(2);
  });
});

test("denied permission falls back to upload, then renders and downloads locally", async ({
  page,
}, info) => {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 720 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          throw new DOMException("denied", "NotAllowedError");
        },
      },
    });
  });
  const photoRequests: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" && request.method() !== "HEAD")
      photoRequests.push(request.url());
  });
  await enter(page);
  await page.getByRole("button", { name: "Enable camera" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "permission was denied" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await upload(page);
  await expect(page.getByText("1 of 1 photos")).toBeVisible();
  await edit(page);
  await page.getByRole("button", { name: "Photos", exact: true }).click();
  await page.getByLabel("Mirror selected photo").check();
  await page.getByLabel("Filter for all photos").selectOption("bw");
  const canvas = page.getByRole("img", { name: "Live photo strip preview" });
  await expect
    .poll(() =>
      canvas.evaluate((node: HTMLCanvasElement) => {
        const pixel = node
          .getContext("2d")
          ?.getImageData(node.width * 0.25, node.height * 0.35, 1, 1).data;
        return pixel ? pixel[0] - pixel[2] : 300;
      }),
    )
    .toBe(0);
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await page.getByLabel("Caption", { exact: true }).fill("Stay close");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByLabel("Caption", { exact: true })).toHaveValue("");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.getByLabel("Caption", { exact: true })).toHaveValue(
    "Stay close",
  );
  await page.getByRole("button", { name: "Stickers", exact: true }).click();
  await page.getByRole("button", { name: "Add Star", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Star", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Export photo strip" }).click();
  await page.getByLabel("Transparent background").check();
  const pendingPNG = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const png = await pendingPNG;
  expect(png.suggestedFilename()).toMatch(/^duxbooth-\d{8}-\d{6}\.png$/);
  const pngBytes = await readFile((await png.path())!);
  expect(pngBytes.subarray(1, 4).toString()).toBe("PNG");
  expect(pngBytes.readUInt32BE(16)).toBe(844);
  expect(pngBytes.readUInt32BE(20)).toBe(990);
  expect(
    await page.evaluate(
      async (file) => {
        const img = await createImageBitmap(
          new Blob([new Uint8Array(file)], { type: "image/png" }),
        );
        const check = document.createElement("canvas");
        const context = check.getContext("2d")!;
        context.drawImage(img, 0, 0);
        img.close();
        return context.getImageData(0, 0, 1, 1).data[3];
      },
      [...pngBytes],
    ),
  ).toBe(0);
  await page.getByLabel("File format").selectOption("jpg");
  const pendingJPG = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JPEG" }).click();
  const jpg = await pendingJPG;
  expect(jpg.suggestedFilename()).toMatch(/^duxbooth-\d{8}-\d{6}\.jpg$/);
  expect(
    (await readFile((await jpg.path())!)).subarray(0, 2).toString("hex"),
  ).toBe("ffd8");
  expect(photoRequests).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("automatic camera capture can pause, cancel, retake, and release camera tracks", async ({
  page,
}) => {
  await page.goto("/");
  test.skip(
    !(await page.evaluate(
      () =>
        typeof document.createElement("canvas").captureStream === "function",
    )),
    "This browser cannot provide the canvas-capture test stream",
  );
  await page.addInitScript(() => {
    const monitor = {
      stops: 0,
      calls: 0,
      audio: [] as (boolean | MediaTrackConstraints | undefined)[],
    };
    Object.assign(window, { cameraMonitor: monitor });
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async (constraints: MediaStreamConstraints) => {
          monitor.calls++;
          monitor.audio.push(constraints.audio);
          const sample = document.createElement("canvas");
          sample.width = 320;
          sample.height = 240;
          const context = sample.getContext("2d")!;
          context.fillStyle = "#cf293f";
          context.fillRect(0, 0, 160, 240);
          context.fillStyle = "#255084";
          context.fillRect(160, 0, 160, 240);
          const stream = sample.captureStream(15);
          const track = stream.getVideoTracks()[0];
          const originalStop = track.stop.bind(track);
          const interval = setInterval(
            () => context.fillRect(160, 0, 160, 240),
            50,
          );
          track.stop = () => {
            clearInterval(interval);
            monitor.stops++;
            originalStop();
          };
          return stream;
        },
        enumerateDevices: async () => [],
      },
    });
  });
  await enter(page, "two");
  await page.getByRole("button", { name: "Enable camera" }).click();
  await expect(
    page.getByRole("button", { name: "Take photo", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Automatic" }).click();
  await page.getByRole("button", { name: "Start sequence" }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("0 of 2 photos")).toBeVisible();
  await page.getByRole("button", { name: "Start sequence" }).click();
  await expect(page.getByText("2 of 2 photos")).toBeVisible({ timeout: 12000 });
  await page.getByRole("button", { name: "Review photos" }).click();
  await expect(
    page.getByRole("heading", { name: "Take a look." }),
  ).toBeVisible();
  const monitor = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            cameraMonitor: { stops: number; calls: number; audio: boolean[] };
          }
        ).cameraMonitor,
    );
  await expect.poll(monitor).toEqual({ stops: 1, calls: 1, audio: [false] });
  await page.getByRole("button", { name: "Retake 1" }).click();
  await expect(page.getByText("Retaking photo 1")).toBeVisible();
  await upload(page);
  await expect(
    page.getByRole("heading", { name: "Take a look." }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Privacy", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Privacy policy" }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Take a look." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Customize print" }).click();
  await page.getByRole("button", { name: "Export photo strip" }).click();
  await page.getByLabel("Output size").selectOption("high");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const bytes = await readFile((await (await pending).path())!);
  expect(bytes.readUInt32BE(16)).toBe(1096);
  await page.getByLabel("File format").selectOption("gif");
  const pendingGif = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download GIF" }).click();
  const gif = await pendingGif;
  expect(gif.suggestedFilename()).toMatch(/^duxbooth-\d{8}-\d{6}\.gif$/);
  const animation = await readFile((await gif.path())!);
  expect(animation.subarray(0, 6).toString()).toBe("GIF89a");
  const frameHeader = Buffer.from([0x21, 0xf9, 0x04]);
  const firstFrame = animation.indexOf(frameHeader);
  expect(firstFrame).toBeGreaterThan(0);
  expect(animation.indexOf(frameHeader, firstFrame + 1)).toBeGreaterThan(
    firstFrame,
  );
});

test("optionally recovers a session and opens the booth offline", async ({
  page,
  context,
}) => {
  await enter(page);
  await page.getByLabel("Recover this session on this device").check();
  await upload(page);
  await expect(page.getByText("1 of 1 photos")).toBeVisible();
  await edit(page);
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await page.getByLabel("Caption", { exact: true }).fill("Offline keepsake");
  await expect
    .poll(() =>
      page.evaluate(
        async () =>
          new Promise<string | undefined>((resolve, reject) => {
            const request = indexedDB.open("duxbooth-session-v1", 1);
            request.onerror = reject;
            request.onsuccess = () => {
              const database = request.result;
              const result = database
                .transaction("sessions")
                .objectStore("sessions")
                .get("current");
              result.onsuccess = () => {
                database.close();
                resolve(result.result?.edit?.caption);
              };
              result.onerror = reject;
            };
          }),
      ),
    )
    .toBe("Offline keepsake");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await page.goto("/booth/");
  await expect(
    page.getByRole("img", { name: "Live photo strip preview" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await expect(page.getByLabel("Caption", { exact: true })).toHaveValue(
    "Offline keepsake",
  );
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Delete session" }).click();
  await expect(
    page.getByRole("heading", { name: "Choose a layout." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "DuxBooth home" }).click();
  await expect(
    page.getByRole("heading", { name: /Capture the moment/ }),
  ).toBeVisible();
});
