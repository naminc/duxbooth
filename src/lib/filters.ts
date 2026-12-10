export const filters = [
  { id: "original", label: "Original", vi: "Gốc", css: "none" },
  {
    id: "bw",
    label: "Black & white",
    vi: "Đen trắng",
    css: "grayscale(1) contrast(1.1)",
  },
  {
    id: "vintage",
    label: "Vintage",
    vi: "Cổ điển",
    css: "sepia(.34) saturate(.78) contrast(.93)",
  },
  { id: "sepia", label: "Sepia", vi: "Nâu đỏ", css: "sepia(.85)" },
  {
    id: "warm",
    label: "Warm",
    vi: "Ấm",
    css: "sepia(.16) saturate(1.24) brightness(1.05)",
  },
  {
    id: "cool",
    label: "Cool",
    vi: "Lạnh",
    css: "sepia(.16) hue-rotate(155deg) saturate(.85)",
  },
  {
    id: "soft",
    label: "Soft",
    vi: "Dịu",
    css: "contrast(.86) brightness(1.09)",
  },
  {
    id: "film",
    label: "Film",
    vi: "Phim",
    css: "sepia(.16) contrast(1.14) saturate(.79)",
  },
  {
    id: "fade",
    label: "Fade",
    vi: "Bạc màu",
    css: "contrast(.75) saturate(.75) brightness(1.06)",
  },
  {
    id: "contrast",
    label: "High contrast",
    vi: "Tương phản cao",
    css: "contrast(1.42) saturate(1.08)",
  },
  {
    id: "retro",
    label: "Retro",
    vi: "Hoài cổ",
    css: "sepia(.32) hue-rotate(-18deg) saturate(1.24)",
  },
  {
    id: "dreamy",
    label: "Dreamy",
    vi: "Mơ màng",
    css: "contrast(.83) brightness(1.19) saturate(.83)",
  },
] as const;

export type Filter = (typeof filters)[number]["id"];
export type Tone = {
  brightness: number;
  contrast: number;
  saturation: number;
  exposure: number;
  temperature: number;
  grain: number;
  vignette: number;
};
export const neutral: Tone = {
  brightness: 1,
  contrast: 1,
  saturation: 1,
  exposure: 0,
  temperature: 0,
  grain: 0,
  vignette: 0,
};

export function filterCss(id: Filter, tone = neutral) {
  const operations = filters.find((filter) => filter.id === id)?.css ?? "none";
  const tweaks = [
    ["brightness", tone.brightness * 2 ** tone.exposure],
    ["contrast", tone.contrast],
    ["saturate", tone.saturation],
  ].flatMap(([name, value]) => (value === 1 ? [] : [name + "(" + value + ")"]));
  if (tone.temperature) {
    tweaks.push("sepia(" + Math.abs(tone.temperature) * 0.35 + ")");
    if (tone.temperature < 0) tweaks.push("hue-rotate(160deg)");
  }
  return (
    [operations === "none" ? "" : operations, ...tweaks]
      .filter(Boolean)
      .join(" ") || "none"
  );
}

const luminance = [0.2126, 0.7152, 0.0722] as const;
const identity = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

// Canvas filter fallback uses the same color matrices and operation order as CSS.
export function colorOperations(css: string) {
  return Array.from(
    css.matchAll(/([a-z-]+)\(([-.\d]+)(?:deg)?\)/g),
    ([, name, raw]) => {
      const amount = Number(raw);
      let matrix = identity;
      let offset = 0;
      if (name === "brightness" || name === "contrast") {
        matrix = identity.map((row) => row.map((value) => value * amount));
        if (name === "contrast") offset = 127.5 * (1 - amount);
      } else if (name === "grayscale" || name === "saturate") {
        const saturation = name === "grayscale" ? 1 - amount : amount;
        matrix = identity.map((row) =>
          row.map(
            (value, i) => value * saturation + luminance[i] * (1 - saturation),
          ),
        );
      } else if (name === "sepia") {
        const sepia = [
          [0.393, 0.769, 0.189],
          [0.349, 0.686, 0.168],
          [0.272, 0.534, 0.131],
        ];
        matrix = identity.map((row, i) =>
          row.map((value, j) => value * (1 - amount) + sepia[i][j] * amount),
        );
      } else if (name === "hue-rotate") {
        const cos = Math.cos((amount * Math.PI) / 180);
        const sin = Math.sin((amount * Math.PI) / 180);
        const hue = [
          [0.787, -0.715, -0.072, -0.213, -0.715, 0.928],
          [-0.213, 0.285, -0.072, 0.143, 0.14, -0.283],
          [-0.213, -0.715, 0.928, -0.787, 0.715, 0.072],
        ];
        matrix = hue.map((row) =>
          row
            .slice(0, 3)
            .map(
              (value, i) =>
                [0.213, 0.715, 0.072][i] + cos * value + sin * row[i + 3],
            ),
        );
      }
      return { matrix, offset };
    },
  );
}

const clamp = (value: number) => Math.min(255, Math.max(0, value));
export function applyColor(data: Uint8ClampedArray, css: string) {
  for (const {
    matrix: [r, g, b],
    offset,
  } of colorOperations(css)) {
    for (let i = 0; i < data.length; i += 4) {
      const red = data[i],
        green = data[i + 1],
        blue = data[i + 2];
      data[i] = clamp(r[0] * red + r[1] * green + r[2] * blue + offset);
      data[i + 1] = clamp(g[0] * red + g[1] * green + g[2] * blue + offset);
      data[i + 2] = clamp(b[0] * red + b[1] * green + b[2] * blue + offset);
    }
  }
}
