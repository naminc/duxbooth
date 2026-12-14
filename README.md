# DuxBooth

[![Version](https://img.shields.io/github/package-json/v/naminc/duxbooth?branch=main&style=flat-square&label=Version&logo=git&logoColor=white&color=eb6d28)](package.json)
[![Validate](https://img.shields.io/github/actions/workflow/status/naminc/duxbooth/ci.yml?branch=main&style=flat-square&label=Validate&logo=github&logoColor=white)](https://github.com/naminc/duxbooth/actions/workflows/ci.yml)
[![Node.js ≥22.14](https://img.shields.io/badge/Node.js-%E2%89%A522.14-43853d?style=flat-square&logo=nodedotjs&logoColor=white)](package.json)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![Website built with Next.js 16](https://img.shields.io/badge/Website-Next.js%2016-111111?style=flat-square&logo=nextdotjs&logoColor=white)](https://booth.stackdux.com)

**Capture the moment. Keep the memory.**

Your little photobooth, anywhere. DuxBooth is a free, privacy-first online photobooth by StackDux. Pick a layout, take photos or import your own, customize a print, and download a PNG, JPEG, or animated GIF.

Production origin `https://booth.stackdux.com`.

## Development

Use Node.js 22.14 or later and the pnpm version in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:3000`. Camera permissions require a secure context. Loopback qualifies on supported browsers. Use an HTTPS preview when testing on another device over the local network.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium webkit
pnpm test:e2e
```

Run `pnpm preview` after building to try the production site and service worker. Set `DUXBOOTH_PORT` if port 3000 is in use. The development server skips service worker registration.

## Source structure

| Path                   | Role                                                                              |
| ---------------------- | --------------------------------------------------------------------------------- |
| `src/app`              | Static routes, metadata, sitemap, robots, and styling                             |
| `src/components/booth` | Capture workflow, camera lifecycle, review, and editor                            |
| `src/components`       | Landing, frame gallery, language, and navigation                                  |
| `src/lib`              | Layout and frame registries, image pipeline, editor history, export, and recovery |
| `public`               | Sample photography, app icons, and PWA manifest                                   |
| `scripts`              | Offline asset manifest generation and static preview                              |
| `tests`                | Unit and browser tests with synthetic photos and camera streams                   |

The editor loads when the user reaches the editing step. Capture normalizes camera or imported photos to bounded local blobs with a 2400 px maximum edge and a 4-megapixel budget. The Canvas renderer uses the same layout geometry, crop, and filter parameters for the live preview and export. Photo-only PNG and JPEG exports use an OffscreenCanvas worker where supported. Exports with text or stickers use the main renderer for the local font stack. High resolution enlarges the output canvas within a 3600 px edge and 10-megapixel budget. Source sharpness depends on the original photo or camera. The lazy-loaded GIF export reveals one photo at a time and uses a worker to encode the animation where supported.

## Privacy and browser support

Photos stay in browser memory by default. Opt-in recovery saves the active session and photos in this browser’s IndexedDB. Turning recovery off clears the saved data. Delete session clears the current session and its saved copy. The service worker precaches public application assets only. The browser stores the selected language locally.

Google Analytics runs automatically on visits. The Privacy page describes the data sent to Google and lets visitors turn analytics off in their browser. Google Tag Manager container `GTM-MDDBLSKH` routes usage data to GA4 destination `G-XEKPJ02578`. The app does not send photos, camera frames, or editor content to analytics.

Current Chrome, Edge, Firefox, and Safari support the APIs used in the core upload and export workflow. Camera availability depends on permissions, browser settings, hardware, and HTTPS. Camera switching, fullscreen, file sharing, and installation vary by device. The share control downloads a copy when file sharing is unavailable. Safari can use pixel color transforms where Canvas filters are unavailable. Imports accept browser-decodable JPEG, PNG, WebP, AVIF, and GIF under 30 MB. Animated imports supply a still image. GIF output is available for layouts with at least two photos.

Test with real hardware before rollout:

- On iOS Safari and Android Chrome, allow and deny camera permissions, then switch front and rear cameras. Verify orientation changes and that the camera indicator goes away after review or exit.
- Try high-resolution exports, download and device sharing, and the installed app with airplane mode enabled after an initial online visit.
- Confirm picker behavior for device-specific image formats and large photos. Convert unsupported HEIC files to JPEG before importing.

## Static deployment

Run `pnpm build` and publish the generated `out/` directory. The host should serve directory indexes such as `/booth/index.html` at `/booth/`, preserve content types, and serve `/sw.js` with a revalidating or no-cache policy. Route requests to their corresponding static files so each page keeps its own SEO metadata.

- **Vercel.** Import the standalone repository, select Node.js 22, set the build command to `pnpm build`, and set the output directory to `out`.
- **Cloudflare Pages.** Use a static Pages project with `pnpm build` as the build command and `out` as the output. Select Node.js 22.
- **Other static hosts.** Upload `out/`, enable HTTPS, and serve directory indexes and the provided 404 page.

Add `booth.stackdux.com` as the project’s custom domain in the host dashboard, follow its DNS verification instructions, then verify HTTPS and canonical URLs.

Official references for [Next.js static exports](https://nextjs.org/docs/app/guides/static-exports), [Cloudflare Pages static Next.js hosting](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/), [Vercel build configuration](https://vercel.com/docs/builds/configure-a-build), and [Canvas filter compatibility](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/filter).

## Assets and license

StackDux publishes the application, original wordmark, geometric strip mark, and vector stickers under the [MIT License](LICENSE).

Fraunces and DM Sans are self-hosted via Fontsource under the SIL Open Font License. The GIF encoder gifenc uses the MIT license. See the [third-party license notices](public/licenses/).

The six `public/images/booth-*.webp` photographs were cropped from an original contact sheet generated with the built-in ImageGen tool. They are used as marketing and layout previews. The `public/images/social.png` image uses the same photos.

> Photorealistic editorial vintage Korean analog photo booth sample photo contact sheet for an independent nostalgic photography website. Exactly 3 columns by 2 rows, six equal rectangular photographs edge to edge with zero gutters, no borders, no lettering or graphic elements. Each cell features two stylish young adult friends, one East Asian woman with long black hair in a burgundy sweater and one mixed-race woman with dark curly hair in a warm tan sweater, from chest up against consistent muted olive and pale brown photo booth curtain. Candid relaxed expressions with warm harsh direct 35mm flash, fine film grain, dark edges, rich warm brown, subtle muted dark red, retro indie magazine, real photography. Distinct poses and expressions per cell: laughter, peace sign, cheek to cheek, one covers smile, serious, eyes shut laughing. Faces remain centered away from edges in every cell so an application can crop each cell separately. Landscape canvas 3:2. No frames, marks, text or objects outside the shots.

A little project by StackDux.

Maintained by [naminc](https://naminc.dev).
