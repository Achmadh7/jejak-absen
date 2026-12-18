-- Allow teachers to still read student names/NIS for their own historical attendance_logs
-- after a student moves to another school_class or exits the school (is_active = false).

CREATE INDEX IF NOT EXISTS idx_attendance_logs_student_teacher
  ON public.attendance_logs(student_id, teacher_id);

DROP POLICY IF EXISTS "students_select_class_or_admin" ON public.students;
CREATE POLICY "students_select_class_or_admin"
  ON public.students FOR SELECT TO authenticated
  USING (
    public.is_school_admin()
    OR EXISTS (
      SELECT 1 FROM public.teacher_classes tc
      WHERE tc.teacher_id = (select auth.uid())
        AND tc.school_class_id = students.school_class_id
    )
    OR EXISTS (
      SELECT 1 FROM public.attendance_logs al
      WHERE al.student_id = students.id
        AND al.teacher_id = (select auth.uid())
    )
  );
