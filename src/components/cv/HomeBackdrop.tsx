"use client";

import dynamic from "next/dynamic";
import { missingChunk } from "@/components/missing-chunk";

const ArchitectureBackdrop = dynamic(
  () => import("@/components/cv/ArchitectureBackdrop").catch(missingChunk),
  { ssr: false }
);

export default function HomeBackdrop() {
  return (
    <div className="home-architecture" aria-hidden="true">
      <div className="home-architecture-viewport">
        <ArchitectureBackdrop />
      </div>
    </div>
  );
}
