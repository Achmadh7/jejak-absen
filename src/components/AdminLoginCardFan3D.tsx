"use client";

import React, { useState } from "react";

interface FanCardData {
  tag: string;
  title: string;
  back: string;
  frontBg: string;
  frontFg: string;
  accent: string;
}

const FAN_CARDS: FanCardData[] = [
  {
    tag: "SCAN",
    title: "QR Statis",
    back: "Scan cepat dari kamera dengan anti-duplikasi harian.",
    frontBg: "linear-gradient(150deg, #FFFFFF 0%, #EAF1FF 100%)",
    frontFg: "#111827",
    accent: "#2A6DF4",
  },
  {
    tag: "REKAP",
    title: "Otomatis",
    back: "Ekspor Excel 3 sheet dan PDF siap diserahkan ke sekolah.",
    frontBg: "linear-gradient(150deg, #1E4FBF 0%, #2A6DF4 100%)",
    frontFg: "#FFFFFF",
    accent: "#BAE6FD",
  },
  {
    tag: "IZIN",
    title: "Online",
    back: "Wali ajukan sakit/izin dan wali kelas menyetujui 1 ketuk.",
    frontBg: "linear-gradient(150deg, #FFFFFF 0%, #F0FDF4 100%)",
    frontFg: "#111827",
    accent: "#059669",
  },
  {
    tag: "AMAN",
    title: "RLS Aktif",
    back: "Peran Admin, Guru, dan Wali dipisahkan langsung di database.",
    frontBg: "linear-gradient(150deg, #0F172A 0%, #1E3A8A 100%)",
    frontFg: "#FFFFFF",
    accent: "#7DD3FC",
  },
];

/**
 * K3 interactive 3D magnetic card fan for the Web Admin login panel.
 * Hover moves cards with Z-depth parallax; clicking pulls a card forward and flips it 180°.
 */
export function AdminLoginCardFan3D() {
  const [flippedIdx, setFlippedIdx] = useState<number | null>(null);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    setPointer({ x, y });
  }

  const mid = (FAN_CARDS.length - 1) / 2;

  return (
    <div
      className="relative my-6 hidden h-[210px] w-full items-center justify-center sm:flex"
      style={{ perspective: "950px" }}
      onPointerMove={handleMove}
      onPointerLeave={() => setPointer({ x: 0, y: 0 })}
    >
      <div
        className="relative flex h-full w-full scale-[0.86] items-center justify-center md:scale-100"
        style={{ transformStyle: "preserve-3d" }}
      >
        {FAN_CARDS.map((card, i) => {
          const isFlipped = flippedIdx === i;
          const d = i - mid;
          const tx = d * 104 + pointer.x * (6 + i * 1.5);
          const ty = Math.abs(d) * 10 + pointer.y * 5;
          const rz = d * 6;
          const tz = -Math.abs(d) * 18;

          const transform = isFlipped
            ? "translate3d(0px, -8px, 90px) rotateY(180deg) scale(1.16)"
            : `translate3d(${tx}px, ${ty}px, ${tz}px) rotateZ(${rz}deg) rotateY(${pointer.x * 8}deg)`;

          return (
            <button
              key={card.tag}
              type="button"
              onClick={() => setFlippedIdx(isFlipped ? null : i)}
              aria-pressed={isFlipped}
              aria-label={`${card.tag}: ${card.title}. Klik untuk membalik kartu`}
              className="absolute h-[146px] w-[108px] cursor-pointer text-left focus-visible:outline-white"
              style={{
                zIndex: isFlipped ? 20 : 10 - Math.round(Math.abs(d)),
                transformStyle: "preserve-3d",
                transform,
                transition:
                  "transform 420ms cubic-bezier(0.22, 1.15, 0.36, 1)",
              }}
            >
              {/* Front */}
              <div
                className="absolute inset-0 flex flex-col justify-between rounded-[18px] border border-white/50 p-3 shadow-2xl"
                style={{
                  background: card.frontBg,
                  color: card.frontFg,
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                }}
              >
                <span
                  className="text-[10px] font-extrabold tracking-[0.08em]"
                  style={{ color: card.accent }}
                >
                  {card.tag}
                </span>
                <strong className="text-[15px] font-black leading-tight">
                  {card.title}
                </strong>
                <span className="text-[9.5px] opacity-75">Klik untuk balik</span>
              </div>

              {/* Back */}
              <div
                className="absolute inset-0 flex flex-col justify-between rounded-[18px] border border-white/70 bg-white p-3 text-[#111827] shadow-2xl"
                style={{
                  transform: "rotateY(180deg)",
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                }}
              >
                <span className="text-[10px] font-extrabold tracking-[0.08em] text-[#2A6DF4]">
                  {card.tag}
                </span>
                <p className="text-[10.5px] font-semibold leading-snug text-[#334155]">
                  {card.back}
                </p>
                <span className="text-[9px] text-[#94A3B8]">
                  Klik untuk tutup
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <span className="pointer-events-none absolute bottom-0 rounded-full bg-black/20 px-3 py-1 text-[10.5px] font-semibold text-white/95 backdrop-blur-sm">
        Hover untuk efek 3D · Klik kartu untuk balik
      </span>
    </div>
  );
}
