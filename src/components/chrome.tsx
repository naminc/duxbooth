"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Camera, ChevronDown, Globe2, Heart, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { setLanguage, useLanguage } from "./language";

export function Mark({ size = 29 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="10"
        y="4"
        width="20"
        height="32"
        rx="3"
        transform="rotate(-12 20 20)"
        fill="currentColor"
      />
      <path
        d="M14.2 10.7 24 8.6l1.2 5.4-9.8 2.1zm1.7 7.9 9.8-2.1 1.2 5.4-9.8 2.1zm1.7 7.9 9.8-2.1 1.1 5.3-9.8 2.1z"
        fill="var(--paper,#F5F1E8)"
      />
      <path
        d="M33 3v7m-3.5-3.5h7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Header() {
  const { lang, t } = useLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = [
    { href: "/", label: t("Home", "Trang chủ") },
    { href: "/frames/", label: t("Frames", "Khung ảnh") },
    { href: "/faq/", label: t("FAQ", "Hỏi đáp") },
    { href: "/about/", label: t("About", "Giới thiệu") },
  ];
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link
          className="brand"
          href="/"
          aria-label={t("DuxBooth home", "Trang chủ DuxBooth")}
        >
          <Mark /> duxbooth<span>.</span>
        </Link>
        <nav
          id="site-nav"
          className={open ? "nav open" : "nav"}
          aria-label={t("Main navigation", "Điều hướng chính")}
        >
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={
                pathname.replace(/\/$/, "") === href.replace(/\/$/, "")
                  ? "page"
                  : undefined
              }
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <label className="language">
            <Globe2 size={15} aria-hidden />
            <select
              aria-label={t("Language", "Ngôn ngữ")}
              value={lang}
              onChange={(event) =>
                setLanguage(event.target.value === "vi" ? "vi" : "en")
              }
            >
              <option value="en">EN</option>
              <option value="vi">VI</option>
            </select>
            <ChevronDown size={12} aria-hidden />
          </label>
          <Link href="/booth/" className="button small dark header-cta">
            <Camera size={16} aria-hidden />
            <span className="header-cta-label">
              {t("Start Booth", "Mở booth")}
            </span>
          </Link>
          <button
            className="icon-button menu-toggle"
            type="button"
            aria-controls="site-nav"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            aria-label={t("Menu", "Trình đơn")}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div>
          <Link className="brand" href="/">
            <Mark size={24} /> duxbooth<span>.</span>
          </Link>
          <p>
            {t("A little project by StackDux.", "Một dự án nhỏ của StackDux.")}
          </p>
          <p>
            {t("Maintained by", "Được duy trì bởi")}{" "}
            <a href="https://naminc.dev">naminc</a>.
          </p>
        </div>
        <nav aria-label={t("Footer navigation", "Điều hướng cuối trang")}>
          <Link href="/frames/">{t("Frames", "Khung ảnh")}</Link>
          <Link href="/privacy/">{t("Privacy", "Quyền riêng tư")}</Link>
          <Link href="/faq/">{t("FAQ", "Hỏi đáp")}</Link>
          <Link href="/about/">MIT</Link>
        </nav>
        <Heart size={19} aria-hidden />
      </div>
    </footer>
  );
}

export function Offline() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

export function SkipLink() {
  const { t } = useLanguage();
  return (
    <a className="skip-link" href="#content">
      {t("Skip to content", "Chuyển đến nội dung")}
    </a>
  );
}
