"use client";

import dynamic from "next/dynamic";
import { missingChunk } from "@/components/missing-chunk";

const MemoryBloomBackdrop = dynamic(
  () => import("@/components/gallery/MemoryBloomBackdrop").catch(missingChunk),
  { ssr: false }
);

export default function GalleryBackdrop() {
  return (
    <div className="gallery-memory-bloom" aria-hidden="true">
      <div className="gallery-memory-bloom-viewport">
        <MemoryBloomBackdrop />
      </div>
    </div>
  );
}
