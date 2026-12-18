import type { AttendanceStatus, SessionContext } from "@/lib/types";

/** Default MaikaVerse AI Gateway (OpenAI-compatible) base URL. */
export const DEFAULT_MAIKAVERSE_BASE_URL = "https://maikaverse.cv/v1";
/** Default model MaikaVerse untuk ringkasan absensi. */
export const DEFAULT_MAIKAVERSE_MODEL = "brna/deepseek-v4.1-flash";

export interface AiGatewayConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

/**
 * Reads MaikaVerse gateway configuration from environment variables.
 * Returns null when MAIKAVERSE_API_KEY is not configured (feature disabled).
 * Server-side only: never expose the API key via NEXT_PUBLIC_ variables.
 */
export function getAiGatewayConfig(
  env: Record<string, string | undefined> = process.env
): AiGatewayConfig | null {
  const apiKey = (env.MAIKAVERSE_API_KEY ?? "").trim();
  if (!apiKey) return null;

  const rawBaseUrl =
    (env.MAIKAVERSE_BASE_URL ?? "").trim() || DEFAULT_MAIKAVERSE_BASE_URL;
  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  const model = (env.MAIKAVERSE_MODEL ?? "").trim() || DEFAULT_MAIKAVERSE_MODEL;

  return { baseUrl, apiKey, model };
}

export interface AiChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export type AiChatResult =
  | { ok: true; text: string; model: string }
  | { ok: false; error: string; status?: number };

export interface AiChatOptions {
  config?: AiGatewayConfig | null;
  model?: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

/**
 * Calls the MaikaVerse OpenAI-compatible /chat/completions endpoint.
 * Never throws: failures are returned as { ok: false, error }.
 */
export async function runAiChat(
  messages: AiChatMessage[],
  options: AiChatOptions = {}
): Promise<AiChatResult> {
  const config = options.config ?? getAiGatewayConfig();
  if (!config) {
    return {
      ok: false,
      error:
        "Integrasi AI belum dikonfigurasi. Isi MAIKAVERSE_API_KEY pada .env.local server.",
    };
  }

  const model = options.model ?? config.model;

  try {
    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: options.maxTokens ?? 800,
        temperature: options.temperature ?? 0.4,
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 45000),
    });

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: `Gateway AI MaikaVerse menolak permintaan (HTTP ${res.status}). Coba lagi beberapa saat.`,
      };
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const text = json.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      return {
        ok: false,
        error: "Gateway AI tidak mengembalikan teks ringkasan.",
      };
    }

    return { ok: true, text: text.trim(), model };
  } catch {
    return {
      ok: false,
      error:
        "Gagal terhubung ke gateway AI MaikaVerse. Periksa koneksi internet server.",
    };
  }
}

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export interface AttendanceAiSnapshotInput {
  className: string;
  contextType: SessionContext;
  subjectName: string | null;
  month: number;
  year: number;
  students: Array<{ id: string; full_name: string }>;
  logs: Array<{
    student_id?: string;
    status: AttendanceStatus;
    session_date?: string;
  }>;
}

export interface AttendanceAiSnapshot {
  className: string;
  roleLabel: string;
  monthLabel: string;
  totalStudents: number;
  recordedStudents: number;
  sessionDays: number;
  totalEntries: number;
  hadirEntries: number;
  terlambatEntries: number;
  sakitEntries: number;
  izinEntries: number;
  alpaEntries: number;
  presentPercentage: number;
  attentionStudents: Array<{
    name: string;
    alpa: number;
    sakit: number;
    izin: number;
  }>;
}

/**
 * Pure aggregation of monthly attendance data into a compact snapshot
 * for the AI summary prompt (no network, no Supabase).
 */
export function buildAttendanceAiSnapshot(
  input: AttendanceAiSnapshotInput
): AttendanceAiSnapshot {
  const counts: Record<AttendanceStatus, number> = {
    H: 0,
    T: 0,
    S: 0,
    I: 0,
    A: 0,
  };
  const perStudent = new Map<
    string,
    { name: string; alpa: number; sakit: number; izin: number }
  >();
  const recordedIds = new Set<string>();
  const sessionDays = new Set<string>();

  for (const log of input.logs) {
    counts[log.status] += 1;
    if (log.session_date) sessionDays.add(log.session_date);
    if (log.student_id) {
      recordedIds.add(log.student_id);
      const student = input.students.find((s) => s.id === log.student_id);
      const entry = perStudent.get(log.student_id) ?? {
        name: student?.full_name ?? "Siswa",
        alpa: 0,
        sakit: 0,
        izin: 0,
      };
      if (log.status === "A") entry.alpa += 1;
      else if (log.status === "S") entry.sakit += 1;
      else if (log.status === "I") entry.izin += 1;
      perStudent.set(log.student_id, entry);
    }
  }

  const totalEntries = input.logs.length;
  const hadirEntries = counts.H + counts.T;

  const roleLabel =
    input.contextType === "HOMEROOM"
      ? "Wali Kelas"
      : input.subjectName
        ? `Guru Bidang ${input.subjectName}`
        : "Guru Bidang";

  const attentionStudents = [...perStudent.values()]
    .filter((s) => s.alpa + s.sakit + s.izin > 0)
    .sort(
      (a, b) =>
        b.alpa * 2 + b.sakit + b.izin - (a.alpa * 2 + a.sakit + a.izin)
    )
    .slice(0, 8);

  return {
    className: input.className,
    roleLabel,
    monthLabel: `${MONTH_NAMES_ID[input.month - 1] ?? input.month} ${input.year}`,
    totalStudents: input.students.length,
    recordedStudents: recordedIds.size,
    sessionDays: sessionDays.size,
    totalEntries,
    hadirEntries,
    terlambatEntries: counts.T,
    sakitEntries: counts.S,
    izinEntries: counts.I,
    alpaEntries: counts.A,
    presentPercentage:
      totalEntries > 0
        ? Math.round((hadirEntries / totalEntries) * 100)
        : 0,
    attentionStudents,
  };
}

export const AI_SUMMARY_SYSTEM_PROMPT = `Anda adalah asisten analitik absensi sekolah dasar pada aplikasi "Jejak Absen".
Tugasan Anda: mengubah data rekap kehadiran menjadi ringkasan naratif singkat dalam Bahasa Indonesia.

Aturan menulis:
- Hanya gunakan angka yang diberikan, jangan mengarang data.
- Sebutkan persentase kehadiran, jumlah entri per kategori (Hadir, Terlambat, Sakit, Izin, Alpa), hari efektif, dan cakupan siswa tercatat.
- Soroti siswa yang perlu perhatian bila tercantum dalam data.
- Tutup dengan 1-2 rekomendasi tindak lanjut guru yang praktis dan ramah.
- Maksimal 180 kata. Boleh memakai bullet sederhana, tanpa heading markdown berat.`;

/**
 * Builds the user prompt carrying the aggregated attendance snapshot.
 */
export function buildAttendanceAiPrompt(
  snapshot: AttendanceAiSnapshot
): string {
  const lines = [
    `Kelas: ${snapshot.className} (${snapshot.roleLabel})`,
    `Periode: ${snapshot.monthLabel}`,
    `Siswa aktif: ${snapshot.totalStudents} siswa`,
    `Siswa yang sudah tercatat absen: ${snapshot.recordedStudents} siswa`,
    `Hari efektif tercatat: ${snapshot.sessionDays} hari`,
    `Total entri absensi: ${snapshot.totalEntries} entri`,
    `Entri Hadir (termasuk terlambat): ${snapshot.hadirEntries}`,
    `Entri Terlambat: ${snapshot.terlambatEntries}`,
    `Entri Sakit: ${snapshot.sakitEntries}`,
    `Entri Izin: ${snapshot.izinEntries}`,
    `Entri Alpa: ${snapshot.alpaEntries}`,
    `Persentase kehadiran (entri hadir / total entri): ${snapshot.presentPercentage}%`,
  ];

  if (snapshot.attentionStudents.length > 0) {
    lines.push("Siswa yang perlu perhatian (alpa/sakit/izin terbanyak):");
    for (const s of snapshot.attentionStudents) {
      lines.push(
        `- ${s.name}: ${s.alpa} alpa, ${s.sakit} sakit, ${s.izin} izin`
      );
    }
  } else {
    lines.push("Tidak ada siswa dengan catatan alpa/sakit/izin.");
  }

  return lines.join("\n");
}