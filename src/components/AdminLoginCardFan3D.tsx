"use client";

import Image from "next/image";
import React, { useRef } from "react";

/** 3-layer parallax 3D school emblem centerpiece for the login brand panel. */
export function AdminLoginCardFan3D() {
  const hostRef = useRef<HTMLDivElement>(null);

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    const host = hostRef.current;
    if (!host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    host.style.transform = `rotateY(${x * 16}deg) rotateX(${-y * 12}deg)`;
  }

  function handleLeave() {
    if (hostRef.current) hostRef.current.style.transform = "";
  }

  return (
    <div
      className="relative flex min-h-[188px] w-full flex-1 items-center justify-center sm:min-h-[264px]"
      style={{ perspective: "960px", transformStyle: "preserve-3d" }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      <div
        ref={hostRef}
        className="flex items-center justify-center"
        style={{
          transformStyle: "preserve-3d",
          transition: "transform 500ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div className="l05-stack-3d relative flex h-[144px] w-[144px] items-center justify-center sm:h-[196px] sm:w-[196px]">
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-[#7F1D1D] opacity-90"
            style={{ transform: "translateZ(-34px) scale(1.06)" }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full border border-white/50 bg-[#FECACA] opacity-45"
            style={{ transform: "translateZ(-17px) scale(1.02)" }}
          />
          <div
            className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-white bg-white p-3 shadow-2xl"
            style={{ transform: "translateZ(22px)" }}
          >
            <Image
              src="/school-logo.png"
              alt="Logo SDS KUSUMA BANGSA II"
              width={172}
              height={172}
              priority
              className="h-full w-full object-contain"
            />
            <div
              aria-hidden="true"
              className="l05-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-white/25"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
