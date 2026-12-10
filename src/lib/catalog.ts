export type Layout = {
  id: string;
  name: string;
  vi: string;
  description: [string, string];
  columns: number;
  rows: number;
  cell: [number, number];
  padding: number;
  gap: number;
  footer: number;
};

export const layouts: Layout[] = [
  {
    id: "two",
    name: "Classic 2",
    vi: "Dải 2 ảnh",
    description: ["Two photos, one strip", "Hai ảnh trên một dải"],
    columns: 1,
    rows: 2,
    cell: [480, 355],
    padding: 34,
    gap: 18,
    footer: 65,
  },
  {
    id: "three",
    name: "Classic 3",
    vi: "Dải 3 ảnh",
    description: ["The classic vertical strip", "Dải ảnh dọc cổ điển"],
    columns: 1,
    rows: 3,
    cell: [480, 355],
    padding: 34,
    gap: 18,
    footer: 73,
  },
  {
    id: "four",
    name: "Korean 4-cut",
    vi: "Dải 4 ảnh Hàn Quốc",
    description: ["Four moments in a row", "Bốn khoảnh khắc trên một dải"],
    columns: 1,
    rows: 4,
    cell: [480, 345],
    padding: 34,
    gap: 18,
    footer: 78,
  },
  {
    id: "grid-four",
    name: "2 × 2 grid",
    vi: "Lưới 2 × 2",
    description: ["Four square photos", "Bốn ảnh vuông"],
    columns: 2,
    rows: 2,
    cell: [460, 460],
    padding: 38,
    gap: 20,
    footer: 78,
  },
  {
    id: "grid-six",
    name: "2 × 3 grid",
    vi: "Lưới 2 × 3",
    description: ["Six small moments", "Sáu khoảnh khắc nhỏ"],
    columns: 2,
    rows: 3,
    cell: [440, 350],
    padding: 35,
    gap: 18,
    footer: 80,
  },
  {
    id: "grid-eight",
    name: "2 × 4 grid",
    vi: "Lưới 2 × 4",
    description: ["An eight-photo contact sheet", "Tờ ảnh tiếp xúc tám khung"],
    columns: 2,
    rows: 4,
    cell: [420, 325],
    padding: 34,
    gap: 18,
    footer: 80,
  },
  {
    id: "portrait",
    name: "Single portrait",
    vi: "Ảnh chân dung",
    description: ["One photo in portrait format", "Một ảnh theo chiều dọc"],
    columns: 1,
    rows: 1,
    cell: [760, 1000],
    padding: 42,
    gap: 0,
    footer: 85,
  },
  {
    id: "polaroid",
    name: "Instant print",
    vi: "Ảnh lấy liền",
    description: [
      "A square with a wide margin",
      "Ảnh vuông với viền dưới rộng",
    ],
    columns: 1,
    rows: 1,
    cell: [760, 760],
    padding: 42,
    gap: 0,
    footer: 146,
  },
];

export const count = (layout: Layout) => layout.columns * layout.rows;
export const getLayout = (id: string) =>
  layouts.find((layout) => layout.id === id) ?? layouts[2];

export function geometry(
  layout: Layout,
  padding = layout.padding,
  gap = layout.gap,
) {
  const [w, h] = layout.cell;
  const width = padding * 2 + w * layout.columns + gap * (layout.columns - 1);
  const height =
    padding * 2 + h * layout.rows + gap * (layout.rows - 1) + layout.footer;
  const cells = Array.from({ length: count(layout) }, (_, index) => ({
    x: padding + (index % layout.columns) * (w + gap),
    y: padding + Math.floor(index / layout.columns) * (h + gap),
    w,
    h,
  }));
  return {
    width,
    height,
    cells,
    footerY: height - padding - layout.footer / 2,
  };
}

export const colors = [
  "#F5F1E8",
  "#E8BFC5",
  "#C8D3BE",
  "#CFC7DF",
  "#928779",
  "#20201E",
  "#FFFFFF",
];
export const stickerGlyphs = {
  heart: "♥",
  star: "★",
  sparkle: "✦",
  bow: "୨୧",
  flower: "✿",
  diamond: "◆",
  film: "▣",
  emoji: "☺️",
};
export type StickerKind = keyof typeof stickerGlyphs;
export type Sticker = {
  id: string;
  kind: StickerKind;
  x: number;
  y: number;
  size: number;
  rotation: number;
};
export type Pattern = "plain" | "dots" | "stripes" | "film";
export type Frame = {
  id: string;
  name: string;
  vi: string;
  background: string;
  ink: string;
  pattern: Pattern;
  border: boolean;
  font: "serif" | "sans" | "mono";
  sticker?: StickerKind;
};

export const frames: Frame[] = [
  {
    id: "classic",
    name: "Sunday Paper",
    vi: "Giấy Chủ Nhật",
    background: "#F5F1E8",
    ink: "#20201E",
    pattern: "plain",
    border: false,
    font: "serif",
  },
  {
    id: "korean",
    name: "Soft Focus",
    vi: "Dịu Nhẹ",
    background: "#E8BFC5",
    ink: "#582F38",
    pattern: "plain",
    border: false,
    font: "sans",
  },
  {
    id: "vintage",
    name: "Midnight Film",
    vi: "Phim Nửa Đêm",
    background: "#20201E",
    ink: "#F5F1E8",
    pattern: "film",
    border: false,
    font: "mono",
  },
  {
    id: "y2k",
    name: "Digital Daydream",
    vi: "Mộng Kỹ Thuật Số",
    background: "#CFC7DF",
    ink: "#403453",
    pattern: "dots",
    border: true,
    font: "mono",
    sticker: "star",
  },
  {
    id: "pastel",
    name: "Sage Days",
    vi: "Ngày Xanh",
    background: "#C8D3BE",
    ink: "#303B28",
    pattern: "plain",
    border: false,
    font: "serif",
  },
  {
    id: "love",
    name: "Love Letter",
    vi: "Thư Tình",
    background: "#E8BFC5",
    ink: "#742F40",
    pattern: "plain",
    border: true,
    font: "serif",
    sticker: "heart",
  },
  {
    id: "birthday",
    name: "Make a Wish",
    vi: "Điều Ước",
    background: "#FFF0B8",
    ink: "#563E28",
    pattern: "dots",
    border: false,
    font: "sans",
    sticker: "sparkle",
  },
  {
    id: "mono",
    name: "In Black & White",
    vi: "Đen Trắng",
    background: "#FFFFFF",
    ink: "#20201E",
    pattern: "plain",
    border: true,
    font: "mono",
  },
  {
    id: "christmas",
    name: "Evergreen",
    vi: "Giáng Sinh",
    background: "#30483E",
    ink: "#F5F1E8",
    pattern: "stripes",
    border: true,
    font: "serif",
    sticker: "star",
  },
  {
    id: "new-year",
    name: "After Midnight",
    vi: "Sau Nửa Đêm",
    background: "#2F2740",
    ink: "#F5D590",
    pattern: "dots",
    border: false,
    font: "serif",
    sticker: "sparkle",
  },
  {
    id: "tet",
    name: "Tết Mornings",
    vi: "Sáng Ngày Tết",
    background: "#8B3035",
    ink: "#FAE6A4",
    pattern: "plain",
    border: true,
    font: "serif",
    sticker: "flower",
  },
];

export const frameCategories = [
  "Classic",
  "Korean minimal",
  "Vintage film",
  "Y2K",
  "Pastel",
  "Love",
  "Birthday",
  "Black and white",
  "Christmas",
  "New Year",
  "Vietnamese Tết",
];
export const frameCategoriesVi = [
  "Cổ điển",
  "Tối giản Hàn Quốc",
  "Phim cổ điển",
  "Y2K",
  "Pastel",
  "Tình yêu",
  "Sinh nhật",
  "Đen trắng",
  "Giáng Sinh",
  "Năm mới",
  "Tết Việt Nam",
];
