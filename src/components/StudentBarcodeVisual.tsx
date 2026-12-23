"use client";

import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import React, { useEffect, useRef, useState } from "react";
import type { BarcodeFormat } from "@/lib/types";

export function StudentBarcodeVisual({
  value,
  format,
  size = 128,
}: {
  value: string;
  format: BarcodeFormat;
  size?: number;
}) {
  const [qrUrl, setQrUrl] = useState<string>("");
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    let active = true;
    if (format === "QR_CODE") {
      QRCode.toDataURL(value, {
        width: size * 2,
        margin: 1,
        color: {
          dark: "#111827",
          light: "#FFFFFF",
        },
      })
        .then((url) => {
          if (active) setQrUrl(url);
        })
        .catch(() => {
          if (active) setQrUrl("");
        });
    } else if (svgRef.current) {
      try {
        JsBarcode(svgRef.current, value, {
          format: "CODE128",
          lineColor: "#111827",
          background: "#FFFFFF",
          width: 1.8,
          height: Math.max(44, Math.round(size * 0.45)),
          displayValue: true,
          fontSize: 12,
          margin: 6,
        });
      } catch {
        // Ignore barcode encoding errors for invalid inputs
      }
    }
    return () => {
      active = false;
    };
  }, [value, format, size]);

  if (format === "CODE_128") {
    return (
      <div className="inline-flex items-center justify-center rounded-xl bg-white p-2 border border-neutral-200">
        <svg ref={svgRef} aria-label={`Barcode ${value}`} />
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center justify-center rounded-xl bg-white p-2 border border-neutral-200">
      {qrUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={qrUrl}
          alt={`QR ${value}`}
          width={size}
          height={size}
          className="block"
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="flex items-center justify-center text-xs text-neutral-500"
        >
          Memuat QR...
        </div>
      )}
    </div>
  );
}

export async function downloadStudentBarcodePng(params: {
  barcodeValue: string;
  studentName: string;
  nis: string;
  className: string;
}) {
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 560;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#111827";
  ctx.fillRect(0, 0, canvas.width, 78);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("KARTU ABSENSI SISWA SD", canvas.width / 2, 36);
  ctx.font = "14px sans-serif";
  ctx.fillText(params.className, canvas.width / 2, 60);

  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, params.barcodeValue, {
    width: 300,
    margin: 2,
    color: { dark: "#111827", light: "#FFFFFF" },
  });
  ctx.drawImage(qrCanvas, (canvas.width - 300) / 2, 104);

  ctx.fillStyle = "#111827";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(params.studentName, canvas.width / 2, 446);

  ctx.fillStyle = "#4B5563";
  ctx.font = "16px monospace";
  ctx.fillText(`NIS: ${params.nis} (${params.barcodeValue})`, canvas.width / 2, 482);

  ctx.fillStyle = "#6B7280";
  ctx.font = "13px sans-serif";
  ctx.fillText("Tunjukkan kartu ke kamera guru saat masuk kelas", canvas.width / 2, 524);

  const link = document.createElement("a");
  link.download = `kartu-${params.nis}-${params.studentName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
