-- Prevent deleting a teacher or teacher_classes row from cascading away
-- shared student master records, parent links, and other teachers' logs.
ALTER TABLE public.students
  DROP CONSTRAINT IF EXISTS students_teacher_id_fkey,
  DROP CONSTRAINT IF EXISTS students_class_id_fkey,
  DROP CONSTRAINT IF EXISTS students_teacher_id_class_id_nis_key;

ALTER TABLE public.students
  ADD CONSTRAINT students_teacher_id_fkey
    FOREIGN KEY (teacher_id) REFERENCES public.teachers(id) ON DELETE SET NULL,
  ADD CONSTRAINT students_class_id_fkey
    FOREIGN KEY (class_id) REFERENCES public.teacher_classes(id) ON DELETE SET NULL;

-- Lock down direct PostgREST updates on public.teachers so teachers can only
-- modify profile preference columns; role/class/email columns stay server-managed.
REVOKE UPDATE ON TABLE public.teachers FROM authenticated, anon;
GRANT UPDATE (name, school_name, phone_number, late_cutoff_time)
  ON TABLE public.teachers TO authenticated;
