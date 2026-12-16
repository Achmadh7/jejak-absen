"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { TeacherClass, TeacherProfile } from "@/lib/types";

const CLASS_STORAGE_KEY = "absensi_selected_class_id";

export interface TeacherSessionState {
  loading: boolean;
  error: string | null;
  teacher: TeacherProfile | null;
  classes: TeacherClass[];
  selectedClassId: string;
  selectedClass: TeacherClass | null;
  privateSettings: {
    wa_gateway_url: string;
    has_gateway_token: boolean;
  };
  setSelectedClassId: (id: string) => void;
  refreshProfile: () => Promise<void>;
}

export function useTeacherSession(): TeacherSessionState {
  const router = useRouter();
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [teacher, setTeacher] = useState<TeacherProfile | null>(null);
  const [classes, setClasses] = useState<TeacherClass[]>([]);
  const [selectedClassId, setSelectedClassIdState] = useState<string>("");
  const [privateSettings, setPrivateSettings] = useState({
    wa_gateway_url: "",
    has_gateway_token: false,
  });

  useEffect(() => {
    let active = true;
    fetch("/api/me", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        if (res.status === 403) {
          router.replace("/app-only");
          return;
        }
        const json = (await res.json()) as {
          error?: string;
          accountType?: "ADMIN" | "TEACHER";
          teacher?: TeacherProfile;
          classes?: TeacherClass[];
          privateSettings?: { wa_gateway_url: string; has_gateway_token: boolean };
        };
        if (!active) return;
        if (json.accountType === "ADMIN") {
          router.replace("/admin");
          return;
        }
        if (!res.ok || !json.teacher) {
          setError(json.error ?? "Gagal memuat profil guru.");
          return;
        }

        const loadedClasses = json.classes ?? [];
        setError(null);
        setTeacher(json.teacher);
        setClasses(loadedClasses);
        setPrivateSettings(
          json.privateSettings ?? { wa_gateway_url: "", has_gateway_token: false }
        );

        const savedClassId =
          typeof window !== "undefined"
            ? localStorage.getItem(CLASS_STORAGE_KEY)
            : null;
        const canCombineAll =
          json.teacher.role_type === "BOTH" && loadedClasses.length > 1;
        const validSaved =
          savedClassId === "ALL" && canCombineAll
            ? "ALL"
            : loadedClasses.find((c) => c.id === savedClassId)?.id;
        const nextId =
          validSaved ?? (canCombineAll ? "ALL" : loadedClasses[0]?.id ?? "");
        setSelectedClassIdState(nextId);
        if (nextId && typeof window !== "undefined") {
          localStorage.setItem(CLASS_STORAGE_KEY, nextId);
        }
      })
      .catch(() => {
        if (active) setError("Koneksi ke server terputus.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router, refreshTick]);

  const refreshProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRefreshTick((t) => t + 1);
  }, []);

  const setSelectedClassId = useCallback((id: string) => {
    setSelectedClassIdState(id);
    if (typeof window !== "undefined") {
      localStorage.setItem(CLASS_STORAGE_KEY, id);
    }
  }, []);

  const selectedClass =
    selectedClassId === "ALL" && teacher?.role_type === "BOTH" && classes.length > 0
      ? {
          ...classes[0],
          id: "ALL",
          class_name: "Semua Kelas (Wali + Bidang)",
          subject_name:
            classes
              .map((c) => c.subject_name)
              .filter(Boolean)
              .join(", ") || null,
          context_type: "HOMEROOM" as const,
        }
      : classes.find((c) => c.id === selectedClassId) ?? classes[0] ?? null;

  return {
    loading,
    error,
    teacher,
    classes,
    selectedClassId,
    selectedClass,
    privateSettings,
    setSelectedClassId,
    refreshProfile,
  };
}
