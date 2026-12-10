"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { Photo } from "@/lib/document";
import type { Filter } from "@/lib/filters";
import { filterCss } from "@/lib/filters";

export function Thumb({
  photo,
  alt,
  filter = "original",
}: {
  photo: Photo | null;
  alt: string;
  filter?: Filter;
}) {
  const [asset, setAsset] = useState<{ photo: Photo; url: string }>();
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo.blob);
    let disposed = false;
    queueMicrotask(() => {
      if (!disposed) setAsset({ photo, url });
    });
    return () => {
      disposed = true;
      URL.revokeObjectURL(url);
    };
  }, [photo]);
  if (!photo || asset?.photo !== photo) return null;
  return (
    <Image
      src={asset.url}
      alt={alt}
      width={photo.width}
      height={photo.height}
      unoptimized
      style={{ filter: filterCss(filter) }}
    />
  );
}
