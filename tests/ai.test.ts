import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_MAIKAVERSE_BASE_URL,
  DEFAULT_MAIKAVERSE_MODEL,
  buildAttendanceAiPrompt,
  buildAttendanceAiSnapshot,
  getAiGatewayConfig,
  runAiChat,
} from "@/lib/server-ai";

describe("server-ai (MaikaVerse gateway)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns null when MAIKAVERSE_API_KEY is missing", () => {
    expect(getAiGatewayConfig({})).toBeNull();
    expect(getAiGatewayConfig({ MAIKAVERSE_API_KEY: "   " })).toBeNull();
  });

  it("applies defaults and trims trailing slash on base URL", () => {
    const config = getAiGatewayConfig({
      MAIKAVERSE_API_KEY: "sk-mka-demo",
      MAIKAVERSE_BASE_URL: "https://maikaverse.cv/v1///",
    });
    expect(config).toEqual({
      baseUrl: DEFAULT_MAIKAVERSE_BASE_URL,
      apiKey: "sk-mka-demo",
      model: DEFAULT_MAIKAVERSE_MODEL,
    });
  });

  it("honours MAIKAVERSE_BASE_URL and MAIKAVERSE_MODEL overrides", () => {
    const config = getAiGatewayConfig({
      MAIKAVERSE_API_KEY: "sk-mka-demo",
      MAIKAVERSE_BASE_URL: "https://gateway.sekolah.id/v1",
      MAIKAVERSE_MODEL: "brna/gpt-oss-120b",
    });
    expect(config?.baseUrl).toBe("https://gateway.sekolah.id/v1");
    expect(config?.model).toBe("brna/gpt-oss-120b");
  });

  it("aggregates a monthly attendance snapshot", () => {
    const snapshot = buildAttendanceAiSnapshot({
      className: "Kelas 1A",
      contextType: "HOMEROOM",
      subjectName: null,
      month: 12,
      year: 2026,
      students: [
        { id: "s1", full_name: "Aisyah" },
        { id: "s2", full_name: "Budi" },
        { id: "s3", full_name: "Citra" },
      ],
      logs: [
        { student_id: "s1", status: "H", session_date: "2026-12-01" },
        { student_id: "s2", status: "T", session_date: "2026-12-01" },
        { student_id: "s3", status: "S", session_date: "2026-12-02" },
        { student_id: "s1", status: "A", session_date: "2026-12-02" },
        { student_id: "s2", status: "I", session_date: "2026-12-03" },
      ],
    });

    expect(snapshot.roleLabel).toBe("Wali Kelas");
    expect(snapshot.monthLabel).toBe("Desember 2026");
    expect(snapshot.totalStudents).toBe(3);
    expect(snapshot.recordedStudents).toBe(3);
    expect(snapshot.sessionDays).toBe(3);
    expect(snapshot.totalEntries).toBe(5);
    expect(snapshot.hadirEntries).toBe(2); // H + T
    expect(snapshot.terlambatEntries).toBe(1);
    expect(snapshot.sakitEntries).toBe(1);
    expect(snapshot.izinEntries).toBe(1);
    expect(snapshot.alpaEntries).toBe(1);
    expect(snapshot.presentPercentage).toBe(40); // 2/5
    // Aisyah (1 alpa) should lead the attention list.
    expect(snapshot.attentionStudents[0]?.name).toBe("Aisyah");
  });

  it("labels subject teacher classes and handles empty data", () => {
    const snapshot = buildAttendanceAiSnapshot({
      className: "Kelas 4B",
      contextType: "SUBJECT",
      subjectName: "PJOK",
      month: 1,
      year: 2027,
      students: [],
      logs: [],
    });

    expect(snapshot.roleLabel).toBe("Guru Bidang PJOK");
    expect(snapshot.monthLabel).toBe("Januari 2027");
    expect(snapshot.presentPercentage).toBe(0);
    expect(snapshot.attentionStudents).toEqual([]);

    const prompt = buildAttendanceAiPrompt(snapshot);
    expect(prompt).toContain("Kelas: Kelas 4B (Guru Bidang PJOK)");
    expect(prompt).toContain("Tidak ada siswa dengan catatan alpa/sakit/izin.");
  });

  it("posts an OpenAI-compatible payload and trims the reply", async () => {
    const fetchMock = vi.fn(
      async (_url: string | URL, _init?: RequestInit) => {
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: "  Kelas 1A tumbuh positif.  " } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await runAiChat(
      [
        { role: "system", content: "sys" },
        { role: "user", content: "ringkas" },
      ],
      {
        config: {
          baseUrl: "https://maikaverse.cv/v1",
          apiKey: "sk-mka-demo",
          model: "brna/deepseek-v4.1-flash",
        },
      }
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.text).toBe("Kelas 1A tumbuh positif.");
    expect(result.model).toBe("brna/deepseek-v4.1-flash");

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://maikaverse.cv/v1/chat/completions");
    const headers = (init?.headers ?? {}) as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer sk-mka-demo");
    const payload = JSON.parse(String(init?.body)) as {
      model: string;
      messages: Array<{ role: string; content: string }>;
    };
    expect(payload.model).toBe("brna/deepseek-v4.1-flash");
    expect(payload.messages).toHaveLength(2);
  });

  it("surfaces gateway HTTP failures without throwing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "rate limit" }), {
            status: 429,
          })
      )
    );

    const result = await runAiChat([{ role: "user", content: "hai" }], {
      config: {
        baseUrl: "https://maikaverse.cv/v1",
        apiKey: "sk-mka-demo",
        model: DEFAULT_MAIKAVERSE_MODEL,
      },
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(429);
    expect(result.error).toContain("429");
  });

  it("fails fast with a friendly error when unconfigured", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await runAiChat([{ role: "user", content: "hai" }], {
      config: null,
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("MAIKAVERSE_API_KEY");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats network exceptions as a failed result", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("ETIMEDOUT");
      })
    );

    const result = await runAiChat([{ role: "user", content: "hai" }], {
      config: {
        baseUrl: "https://maikaverse.cv/v1",
        apiKey: "sk-mka-demo",
        model: DEFAULT_MAIKAVERSE_MODEL,
      },
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("MaikaVerse");
  });
});