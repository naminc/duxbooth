"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  Camera,
  ChevronDown,
  Download,
  Heart,
  Images,
  LockKeyhole,
  ScanLine,
  Sparkles,
} from "lucide-react";
import {
  frameCategories,
  frameCategoriesVi,
  frames,
  layouts,
  count,
  type Frame,
  type Layout,
} from "@/lib/catalog";
import { AnalyticsPreference } from "./analytics";
import { useLanguage } from "./language";

const images = Array.from(
  { length: 6 },
  (_, index) => `/images/booth-${index + 1}.webp`,
);

export function SampleStrip({
  className = "",
  frame = frames[0],
  layout = layouts[1],
  start = 0,
  monochrome = false,
  eager = false,
}: {
  className?: string;
  frame?: Frame;
  layout?: Layout;
  start?: number;
  monochrome?: boolean;
  eager?: boolean;
}) {
  return (
    <div
      className={`sample-strip ${className} ${monochrome ? "monochrome" : ""}`}
      data-pattern={frame.pattern}
      data-border={frame.border || undefined}
      aria-hidden="true"
      style={{ backgroundColor: frame.background, color: frame.ink }}
    >
      <div
        className="sample-photos"
        style={{
          gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: count(layout) }, (_, index) => (
          <div
            className="sample-photo"
            key={index}
            style={{ aspectRatio: layout.cell.join("/") }}
          >
            <Image
              src={images[(start + index) % images.length]}
              alt=""
              fill
              sizes="170px"
              loading={eager ? "eager" : "lazy"}
            />
          </div>
        ))}
      </div>
      <div className="sample-imprint">
        duxbooth. <span>✦</span>
      </div>
    </div>
  );
}

function HeroArtwork() {
  const { t } = useLanguage();
  return (
    <figure
      className="hero-art"
      aria-label={t(
        "Two sample photo strips of friends posing in a photobooth",
        "Hai dải ảnh mẫu của bạn bè trong buồng chụp",
      )}
    >
      <div className="art-orbit" aria-hidden />
      <ScanLine className="art-corner" size={25} aria-hidden />
      <span className="art-star one" aria-hidden>
        ✧
      </span>
      <span className="art-star two" aria-hidden>
        ✦
      </span>
      <span className="art-star three" aria-hidden>
        ✧
      </span>
      <SampleStrip
        className="hero-strip strip-dark"
        frame={frames[2]}
        start={3}
        monochrome
        eager
      />
      <SampleStrip className="hero-strip strip-light" eager />
    </figure>
  );
}

const faqs = [
  [
    "Is DuxBooth really free?",
    "Có thật DuxBooth miễn phí không?",
    "Yes. Every layout, frame, filter, and image download is free. You can use DuxBooth without creating an account, and branding on your photos is entirely optional.",
    "Có. Mọi bố cục, khung ảnh, bộ lọc và lượt tải ảnh đều miễn phí. Bạn không cần tạo tài khoản và có thể tự chọn có thêm dấu hiệu thương hiệu lên ảnh hay không.",
  ],
  [
    "Where do my photos go?",
    "Ảnh của tôi được lưu ở đâu?",
    "Your browser captures, edits, and exports everything right on your device. Photos are kept in memory unless you enable local session recovery. Only you decide where to share a downloaded photo.",
    "Trình duyệt chụp, chỉnh sửa và xuất ảnh ngay trên thiết bị. Ảnh nằm trong bộ nhớ trừ khi bạn bật khôi phục phiên cục bộ. Bạn tự quyết định chia sẻ ảnh đã tải xuống ở đâu.",
  ],
  [
    "Can I use it without a webcam?",
    "Tôi có thể dùng khi không có webcam không?",
    "Yes. Choose Upload photos in the booth. You can add pictures from your device and use the same filters, frames, and export options.",
    "Có. Chọn Tải ảnh lên trong booth. Bạn có thể thêm ảnh từ thiết bị và dùng các bộ lọc, khung ảnh cùng tùy chọn xuất ảnh.",
  ],
  [
    "Does it work on my phone?",
    "DuxBooth có hoạt động trên điện thoại không?",
    "Yes. Open DuxBooth in a modern browser over HTTPS and allow camera access when prompted. You can switch cameras when your device exposes them, or use Upload photos if camera access is unavailable.",
    "Có. Mở DuxBooth trong trình duyệt hiện đại qua HTTPS rồi cho phép truy cập máy ảnh. Bạn có thể đổi camera nếu thiết bị hỗ trợ hoặc chọn Tải ảnh lên khi không dùng được máy ảnh.",
  ],
];

export function FAQ() {
  const { t } = useLanguage();
  return (
    <div className="faq-list">
      {faqs.map(([q, qVi, a, aVi]) => (
        <details key={q}>
          <summary>
            {t(q, qVi)}
            <ChevronDown size={19} aria-hidden />
          </summary>
          <p>{t(a, aVi)}</p>
        </details>
      ))}
    </div>
  );
}

export function LayoutSketch({ layout }: { layout: Layout }) {
  const { columns, rows } = layout;
  return (
    <span
      aria-hidden="true"
      className="layout-sketch"
      style={{
        gridTemplateColumns: `repeat(${columns}, 1fr)`,
        gridTemplateRows: `repeat(${rows}, 1fr)`,
        aspectRatio: `${columns * layout.cell[0]} / ${rows * layout.cell[1] + layout.footer}`,
      }}
    >
      {Array.from({ length: count(layout) }, (_, index) => (
        <span key={index} />
      ))}
    </span>
  );
}

function LayoutPreview() {
  const { t } = useLanguage();
  const [selected, setSelected] = useState(layouts[2]);
  const featured = [layouts[2], layouts[3], layouts[7]];
  return (
    <section className="section container layout-feature" id="layouts">
      <div className="preview-stage">
        <SampleStrip key={selected.id} layout={selected} frame={frames[0]} />
      </div>
      <div>
        <p className="eyebrow"> {t("The layouts", "Bố cục")}</p>
        <h2>{t("Make it yours.", "Tạo dấu ấn riêng.")}</h2>
        <p>
          {t(
            "Start with a classic four-cut, a grid, or an instant print. Every layout is a little different.",
            "Bắt đầu với dải bốn ảnh, lưới hoặc ảnh lấy liền. Mỗi bố cục có một nét riêng.",
          )}
        </p>
        <div
          className="preview-options"
          aria-label={t("Preview layout", "Xem trước bố cục")}
        >
          {featured.map((layout) => (
            <button
              className="option"
              aria-pressed={layout.id === selected.id}
              onClick={() => setSelected(layout)}
              key={layout.id}
            >
              <LayoutSketch layout={layout} />
              {t(layout.name, layout.vi)}
            </button>
          ))}
        </div>
        <Link className="button dark" href={`/booth/?layout=${selected.id}`}>
          <Camera size={17} aria-hidden />
          {t("Use this layout", "Dùng bố cục này")}
        </Link>
      </div>
    </section>
  );
}

export function FrameGallery({ featured = false }: { featured?: boolean }) {
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const source = featured
    ? [frames[0], frames[1], frames[2], frames[4]]
    : frames;
  const visible = source.filter((frame) => {
    const index = frames.indexOf(frame);
    return [
      frame.name,
      frame.vi,
      frameCategories[index],
      frameCategoriesVi[index],
    ].some((value) =>
      value.toLocaleLowerCase().includes(search.toLocaleLowerCase().trim()),
    );
  });
  return (
    <>
      {!featured && (
        <label className="search-label">
          {t("Find a frame", "Tìm khung ảnh")}
          <input
            type="search"
            placeholder={t("Try pastel or vintage", "Thử pastel hoặc cổ điển")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      )}
      <div className="frame-grid">
        {visible.map((frame) => {
          const index = frames.indexOf(frame);
          return (
            <Link
              className="frame-card"
              href={`/booth/?frame=${frame.id}`}
              key={frame.id}
            >
              <div
                className="frame-art"
                style={{ backgroundColor: frame.background }}
              >
                <SampleStrip
                  frame={frame}
                  start={index % 4}
                  monochrome={frame.id === "vintage" || frame.id === "mono"}
                />
              </div>
              <div className="frame-caption">
                <strong>{t(frame.name, frame.vi)}</strong>
                <span>
                  {t(frameCategories[index], frameCategoriesVi[index])}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
      {!visible.length && (
        <p role="status">
          {t("No frames match your search.", "Không tìm thấy khung phù hợp.")}
        </p>
      )}
    </>
  );
}

export function Home() {
  const { t } = useLanguage();
  return (
    <>
      <section className="container hero">
        <div className="hero-copy">
          <p className="eyebrow hero-label">
            <Sparkles size={15} aria-hidden />
            {t(
              "Your little photobooth, anywhere.",
              "Booth ảnh nhỏ của bạn, ở bất cứ đâu.",
            )}
          </p>
          <h1>
            {t("Capture the moment.", "Ghi lại khoảnh khắc.")}
            <br />
            <em>{t("Keep the memory.", "Giữ lại kỷ niệm.")}</em>
          </h1>
          <p className="hero-description">
            {t(
              "A free online photobooth for life’s little moments. Snap a few photos, make them yours, and take home a strip worth keeping.",
              "Booth ảnh trực tuyến miễn phí cho những khoảnh khắc nhỏ. Chụp vài tấm, chỉnh theo ý bạn và lưu lại một dải ảnh đáng nhớ.",
            )}
          </p>
          <div className="hero-actions">
            <Link className="button dark" href="/booth/">
              <Camera size={19} aria-hidden />
              {t("Start photobooth", "Bắt đầu chụp ảnh")}
            </Link>
            <Link className="button secondary" href="/frames/">
              {t("Explore frames", "Khám phá khung ảnh")}
            </Link>
          </div>
          <p className="hero-note">
            <LockKeyhole size={15} aria-hidden />
            {t(
              "Your photos stay on your device.",
              "Ảnh luôn ở trên thiết bị của bạn.",
            )}
          </p>
        </div>
        <HeroArtwork />
      </section>
      <div className="benefit-bar">
        <div className="container benefits">
          <span>
            <Heart size={18} aria-hidden />
            {t("100% free", "Miễn phí 100%")}
          </span>
          <span>
            <LockKeyhole size={18} aria-hidden />
            {t("Privacy first", "Ưu tiên riêng tư")}
          </span>
          <span>
            <ScanLine size={18} aria-hidden />
            {t("No forced watermarks", "Không bắt buộc watermark")}
          </span>
          <span>
            <Download size={18} aria-hidden />
            {t("Instant downloads", "Tải ảnh tức thì")}
          </span>
        </div>
      </div>
      <section className="section container featured">
        <div className="section-head">
          <div>
            <p className="eyebrow">
              <Sparkles size={15} aria-hidden />
              {t("The frame collection", "Bộ sưu tập khung ảnh")}
            </p>
            <h2>{t("Find your frame.", "Tìm khung ảnh của bạn.")}</h2>
          </div>
          <Link className="button secondary" href="/frames/">
            {t("View all frames", "Xem mọi khung")}
          </Link>
        </div>
        <FrameGallery featured />
      </section>
      <LayoutPreview />
      <section className="section steps-section">
        <div className="container">
          <h2>{t("From snap to keepsake.", "Từ tấm ảnh đến kỷ niệm.")}</h2>
          <div className="steps-grid">
            <div>
              <Camera aria-hidden />
              <h3>{t("Take your photos", "Chụp ảnh")}</h3>
              <p>
                {t(
                  "Choose a layout, then strike a pose or upload photos from your device.",
                  "Chọn bố cục rồi tạo dáng, hoặc tải ảnh từ thiết bị.",
                )}
              </p>
            </div>
            <div>
              <Images aria-hidden />
              <h3>{t("Make it yours", "Chỉnh theo ý bạn")}</h3>
              <p>
                {t(
                  "Try a frame, a vintage filter, or a few stickers.",
                  "Thử khung ảnh, bộ lọc cổ điển hoặc vài nhãn dán.",
                )}
              </p>
            </div>
            <div>
              <Download aria-hidden />
              <h3>{t("Keep a copy", "Lưu ảnh")}</h3>
              <p>
                {t(
                  "Download your finished photo strip as a PNG or JPEG.",
                  "Tải dải ảnh hoàn chỉnh dưới dạng PNG hoặc JPEG.",
                )}
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="section container home-faq">
        <div>
          <p className="eyebrow">FAQ</p>
          <h2>{t("A few good questions.", "Một vài câu hỏi thường gặp.")}</h2>
          <Link href="/privacy/" className="text-link">
            {t("Read our privacy policy", "Đọc chính sách riêng tư")}
          </Link>
        </div>
        <FAQ />
      </section>
    </>
  );
}

export function MarketingPage({
  page,
}: {
  page: "frames" | "about" | "privacy" | "faq";
}) {
  const { t } = useLanguage();
  if (page === "frames")
    return (
      <div className="container section page-content">
        <p className="eyebrow">
          {t("The frame collection", "Bộ sưu tập khung ảnh")}
        </p>
        <h1>{t("Find your frame.", "Tìm khung ảnh của bạn.")}</h1>
        <p className="page-intro">
          {t(
            "From warm paper to midnight film, every frame works with every layout.",
            "Từ giấy màu ấm đến phim đêm, mọi khung đều dùng được với mọi bố cục.",
          )}
        </p>
        <FrameGallery />
      </div>
    );
  if (page === "faq")
    return (
      <div className="container section page-content narrow">
        <p className="eyebrow">FAQ</p>
        <h1>{t("Frequently asked questions", "Câu hỏi thường gặp")}</h1>
        <FAQ />
      </div>
    );
  if (page === "about")
    return (
      <article className="container section page-content narrow">
        <p className="eyebrow">StackDux</p>
        <h1>{t("About DuxBooth", "Về DuxBooth")}</h1>
        <p>
          {t(
            "DuxBooth is a free, privacy-first online photobooth by StackDux. Inspired by analog photo strips and Korean photobooths, it gives you a little space to be yourself and make something worth keeping.",
            "DuxBooth là booth ảnh trực tuyến miễn phí, ưu tiên quyền riêng tư, do StackDux phát triển. Lấy cảm hứng từ dải ảnh phim và booth ảnh Hàn Quốc, ứng dụng cho bạn một góc nhỏ để là chính mình và tạo nên điều đáng lưu giữ.",
          )}
        </p>
        <p>
          {t(
            "No registration, no advertisements, and no forced watermarks. The original project code is open source under the MIT license.",
            "Không đăng ký, không quảng cáo và không bắt buộc watermark. Mã nguồn gốc được phát hành theo giấy phép MIT.",
          )}
        </p>
        <Link className="button dark" href="/booth/">
          <Camera size={17} aria-hidden />
          {t("Start photobooth", "Bắt đầu chụp ảnh")}
        </Link>
      </article>
    );
  return (
    <article className="container section page-content narrow">
      <p className="eyebrow">DuxBooth</p>
      <h1>{t("Privacy policy", "Chính sách riêng tư")}</h1>
      <h2>{t("Camera and photos", "Máy ảnh và hình ảnh")}</h2>
      <p>
        {t(
          "DuxBooth asks for camera access only when you turn on the camera or switch devices. It never requests microphone access. Every capture, photo import, edit, and export runs on your device. We never upload photos, collect biometric information, or recognize faces.",
          "DuxBooth chỉ yêu cầu quyền máy ảnh khi bạn bật hoặc chuyển camera. Ứng dụng không yêu cầu quyền micrô. Việc chụp, nhập, chỉnh sửa và xuất ảnh diễn ra ngay trên thiết bị. Chúng tôi không tải ảnh lên, thu thập sinh trắc học hay nhận diện khuôn mặt.",
        )}
      </p>
      <h2>{t("Storage and deletion", "Lưu và xóa dữ liệu")}</h2>
      <p>
        {t(
          "Photos are held in memory during a session. If you turn on local recovery, your current session and photos are saved in this browser’s IndexedDB. Turning recovery off removes that saved copy. Delete session clears both the open and locally saved sessions. Your language choice is stored on this device. The offline cache contains application assets only.",
          "Ảnh được giữ trong bộ nhớ trong phiên. Nếu bật khôi phục cục bộ, phiên và ảnh sẽ được lưu vào IndexedDB của trình duyệt. Tắt khôi phục sẽ xóa bản đã lưu. Xóa phiên sẽ dọn cả phiên đang mở và phiên đã lưu. Ngôn ngữ đã chọn được lưu trên thiết bị. Bộ nhớ ngoại tuyến chỉ chứa tài nguyên ứng dụng.",
        )}
      </p>
      <h2 id="analytics">{t("Analytics", "Thống kê")}</h2>
      <p>
        {t(
          "Google Analytics runs automatically when you visit DuxBooth. Google receives site usage data, such as page visits and basic browser information. Camera frames, photos, and editor content stay on your device and are not sent to analytics. You can turn analytics off here; this browser remembers your choice.",
          "Google Analytics tự chạy khi bạn truy cập DuxBooth. Google nhận dữ liệu sử dụng trang, chẳng hạn như lượt truy cập và thông tin cơ bản về trình duyệt. Khung hình máy ảnh, ảnh và nội dung chỉnh sửa vẫn ở trên thiết bị của bạn và không được gửi đến dịch vụ thống kê. Bạn có thể tắt thống kê tại đây; trình duyệt sẽ ghi nhớ lựa chọn này.",
        )}
      </p>
      <AnalyticsPreference />
      <h2>{t("Site requests and sharing", "Yêu cầu trang và chia sẻ")}</h2>
      <p>
        {t(
          "The app loads its code, fonts, and sample images from the site host. DuxBooth includes no advertisements. If you explicitly share your result using your device’s share menu, your chosen destination handles that file under its own policies.",
          "Ứng dụng tải mã, phông chữ và ảnh mẫu từ máy chủ trang. DuxBooth không có quảng cáo. Nếu bạn chia sẻ kết quả qua trình đơn của thiết bị, nơi nhận sẽ xử lý tệp theo chính sách riêng.",
        )}
      </p>
    </article>
  );
}
