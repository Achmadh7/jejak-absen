-- Canonical Supabase PostgreSQL schema for Absensi SD (Portable for Supabase Cloud & Self-Hosted VPS)
-- Note: Sensitive teacher gateway secrets live in public.teacher_private_settings (authenticated-only RLS).

CREATE TYPE public.teacher_role AS ENUM ('HOMEROOM', 'SUBJECT', 'BOTH');
CREATE TYPE public.session_context AS ENUM ('HOMEROOM', 'SUBJECT');
CREATE TYPE public.attendance_status AS ENUM ('H', 'T', 'S', 'I', 'A');
CREATE TYPE public.input_method AS ENUM ('BARCODE_SCAN', 'MANUAL');
CREATE TYPE public.barcode_format AS ENUM ('QR_CODE', 'CODE_128');
CREATE TYPE public.wa_notify_status AS ENUM ('SKIPPED', 'PENDING', 'SENT', 'FAILED');

CREATE TABLE IF NOT EXISTS public.teachers (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  email_prefix text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  role_type public.teacher_role NOT NULL,
  homeroom_class_name text,
  homeroom_grade smallint CHECK (homeroom_grade IS NULL OR (homeroom_grade BETWEEN 1 AND 6)),
  school_name text NOT NULL DEFAULT 'SDN 01 Harapan Bangsa',
  late_cutoff_time text NOT NULL DEFAULT '07:15',
  wa_mode text NOT NULL DEFAULT 'WA_LINK' CHECK (wa_mode IN ('OFF', 'WA_LINK', 'GATEWAY')),
  is_default_password boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.teacher_private_settings (
  teacher_id uuid PRIMARY KEY REFERENCES public.teachers(id) ON DELETE CASCADE,
  wa_gateway_url text NOT NULL DEFAULT '',
  wa_gateway_token text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.teacher_classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  grade_level smallint NOT NULL CHECK (grade_level BETWEEN 1 AND 6),
  class_name text NOT NULL,
  subject_name text,
  context_type public.session_context NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.teacher_classes(id) ON DELETE CASCADE,
  grade_level smallint NOT NULL CHECK (grade_level BETWEEN 1 AND 6),
  nis text NOT NULL,
  full_name text NOT NULL,
  barcode_value text NOT NULL,
  barcode_format public.barcode_format NOT NULL DEFAULT 'QR_CODE',
  parent_name text NOT NULL DEFAULT '',
  parent_wa_number text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_students_teacher_class_nis UNIQUE (teacher_id, class_id, nis),
  CONSTRAINT uq_students_teacher_class_barcode UNIQUE (teacher_id, class_id, barcode_value)
);

CREATE TABLE IF NOT EXISTS public.attendance_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.teacher_classes(id) ON DELETE CASCADE,
  session_date date NOT NULL,
  context_type public.session_context NOT NULL,
  topic_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_session_unique UNIQUE (teacher_id, class_id, session_date, context_type)
);

CREATE TABLE IF NOT EXISTS public.attendance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  status public.attendance_status NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  input_method public.input_method NOT NULL,
  note text NOT NULL DEFAULT '',
  wa_status public.wa_notify_status NOT NULL DEFAULT 'SKIPPED',
  CONSTRAINT uq_log_session_student UNIQUE (session_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_students_class_id_fk ON public.students(class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_class_id_fk ON public.attendance_sessions(class_id);
CREATE INDEX IF NOT EXISTS idx_students_teacher_barcode ON public.students(teacher_id, barcode_value);
CREATE INDEX IF NOT EXISTS idx_sessions_lookup ON public.attendance_sessions(teacher_id, class_id, session_date);
CREATE INDEX IF NOT EXISTS idx_logs_teacher_session ON public.attendance_logs(teacher_id, session_id);
CREATE INDEX IF NOT EXISTS idx_logs_student ON public.attendance_logs(student_id);

ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_private_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

GRANT SELECT ON public.teachers TO anon, authenticated;
GRANT UPDATE ON public.teachers TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_private_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_classes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.students TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_logs TO authenticated;

CREATE POLICY "teachers_select_directory" ON public.teachers FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "teachers_update_own" ON public.teachers FOR UPDATE TO authenticated USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "teacher_private_settings_select_own" ON public.teacher_private_settings FOR SELECT TO authenticated USING ((select auth.uid()) = teacher_id);
CREATE POLICY "teacher_private_settings_insert_own" ON public.teacher_private_settings FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = teacher_id);
CREATE POLICY "teacher_private_settings_update_own" ON public.teacher_private_settings FOR UPDATE TO authenticated USING ((select auth.uid()) = teacher_id) WITH CHECK ((select auth.uid()) = teacher_id);
CREATE POLICY "teacher_private_settings_delete_own" ON public.teacher_private_settings FOR DELETE TO authenticated USING ((select auth.uid()) = teacher_id);

CREATE POLICY "classes_own_all" ON public.teacher_classes FOR ALL TO authenticated USING ((select auth.uid()) = teacher_id) WITH CHECK ((select auth.uid()) = teacher_id);
CREATE POLICY "students_own_all" ON public.students FOR ALL TO authenticated USING ((select auth.uid()) = teacher_id) WITH CHECK ((select auth.uid()) = teacher_id);
CREATE POLICY "sessions_own_all" ON public.attendance_sessions FOR ALL TO authenticated USING ((select auth.uid()) = teacher_id) WITH CHECK ((select auth.uid()) = teacher_id);
CREATE POLICY "logs_own_all" ON public.attendance_logs FOR ALL TO authenticated USING ((select auth.uid()) = teacher_id) WITH CHECK ((select auth.uid()) = teacher_id);
