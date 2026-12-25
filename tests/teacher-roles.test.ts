import { describe, expect, it } from "vitest";
import {
  computeTeacherRoleFromClasses,
  splitClassesByContext,
} from "@/lib/teacher-role-sync";

describe("computeTeacherRoleFromClasses", () => {
  it("returns HOMEROOM when only homeroom class exists", () => {
    const result = computeTeacherRoleFromClasses([
      { context_type: "HOMEROOM", class_name: "4A", grade_level: 4 },
    ]);
    expect(result).toEqual({
      roleType: "HOMEROOM",
      homeroomClassName: "4A",
      homeroomGrade: 4,
    });
  });

  it("returns SUBJECT when only subject classes exist", () => {
    const result = computeTeacherRoleFromClasses([
      { context_type: "SUBJECT", class_name: "4A", grade_level: 4 },
      { context_type: "SUBJECT", class_name: "5B", grade_level: 5 },
    ]);
    expect(result).toEqual({
      roleType: "SUBJECT",
      homeroomClassName: null,
      homeroomGrade: null,
    });
  });

  it("returns BOTH when teacher has homeroom and subject classes", () => {
    const result = computeTeacherRoleFromClasses([
      { context_type: "HOMEROOM", class_name: "3A", grade_level: 3 },
      { context_type: "SUBJECT", class_name: "3A", grade_level: 3 },
    ]);
    expect(result).toEqual({
      roleType: "BOTH",
      homeroomClassName: "3A",
      homeroomGrade: 3,
    });
  });

  it("uses fallback role and clears homeroom fields when empty", () => {
    const result = computeTeacherRoleFromClasses([], "SUBJECT");
    expect(result).toEqual({
      roleType: "SUBJECT",
      homeroomClassName: null,
      homeroomGrade: null,
    });
  });
});

describe("splitClassesByContext", () => {
  it("separates HOMEROOM and SUBJECT rows without mixing", () => {
    const grouped = splitClassesByContext([
      { id: "1", context_type: "SUBJECT" as const },
      { id: "2", context_type: "HOMEROOM" as const },
      { id: "3", context_type: "SUBJECT" as const },
    ]);
    expect(grouped.homeroom.map((c) => c.id)).toEqual(["2"]);
    expect(grouped.subject.map((c) => c.id)).toEqual(["1", "3"]);
  });
});
