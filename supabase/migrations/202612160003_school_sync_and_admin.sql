-- Class-synced master roster (school_classes + students) + isolated Admin Web Dashboard (admin_users)

CREATE TABLE IF NOT EXISTS public.school_classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_key text NOT NULL UNIQUE,
  class_name text NOT NULL,
  grade_level smallint NOT NULL CHECK (grade_level BETWEEN 1 AND 6),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.normalize_class_key(p_name text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT regexp_replace(
    regexp_replace(lower(trim(coalesce(p_name, ''))), '^kelas\s*', '', 'i'),
    '\s+',
    '',
    'g'
  );
$$;

-- Add school_class_id to teacher_classes and students
ALTER TABLE public.teacher_classes
  ADD COLUMN IF NOT EXISTS school_class_id uuid REFERENCES public.school_classes(id) ON DELETE RESTRICT;

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS school_class_id uuid REFERENCES public.school_classes(id) ON DELETE CASCADE;

ALTER TABLE public.students
  ALTER COLUMN teacher_id DROP NOT NULL,
  ALTER COLUMN class_id DROP NOT NULL;

-- Backfill school_classes from existing teacher_classes
INSERT INTO public.school_classes (class_key, class_name, grade_level)
SELECT DISTINCT ON (public.normalize_class_key(tc.class_name))
  public.normalize_class_key(tc.class_name) AS class_key,
  tc.class_name,
  tc.grade_level
FROM public.teacher_classes tc
WHERE public.normalize_class_key(tc.class_name) <> ''
ON CONFLICT (class_key) DO NOTHING;

UPDATE public.teacher_classes tc
SET school_class_id = sc.id
FROM public.school_classes sc
WHERE sc.class_key = public.normalize_class_key(tc.class_name)
  AND tc.school_class_id IS NULL;

-- Auto-link trigger whenever a teacher_class row is inserted or updated
CREATE OR REPLACE FUNCTION public.sync_teacher_class_school_class()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_key text;
  v_sc_id uuid;
BEGIN
  v_key := public.normalize_class_key(NEW.class_name);
  IF v_key = '' THEN
    RAISE EXCEPTION 'Nama kelas tidak boleh kosong';
  END IF;

  INSERT INTO public.school_classes (class_key, class_name, grade_level)
  VALUES (v_key, trim(NEW.class_name), NEW.grade_level)
  ON CONFLICT (class_key) DO NOTHING;

  SELECT id INTO v_sc_id
  FROM public.school_classes
  WHERE class_key = v_key
  LIMIT 1;

  NEW.school_class_id := v_sc_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_teacher_class_school_class ON public.teacher_classes;
CREATE TRIGGER trg_sync_teacher_class_school_class
  BEFORE INSERT OR UPDATE OF class_name, grade_level
  ON public.teacher_classes
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_teacher_class_school_class();

-- Indexes and uniqueness for shared class roster
CREATE INDEX IF NOT EXISTS idx_teacher_classes_school_class
  ON public.teacher_classes(school_class_id);

CREATE INDEX IF NOT EXISTS idx_students_school_class
  ON public.students(school_class_id);

ALTER TABLE public.students
  DROP CONSTRAINT IF EXISTS uq_students_teacher_class_nis,
  DROP CONSTRAINT IF EXISTS uq_students_teacher_class_barcode;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_students_school_class_nis') THEN
    ALTER TABLE public.students
      ADD CONSTRAINT uq_students_school_class_nis UNIQUE (school_class_id, nis);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_students_barcode_value') THEN
    ALTER TABLE public.students
      ADD CONSTRAINT uq_students_barcode_value UNIQUE (barcode_value);
  END IF;
END $$;

-- Dedicated admin_users table (no write grants to anon or authenticated)
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  school_name text NOT NULL DEFAULT 'SDN 01 Harapan Bangsa',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_users FROM anon, authenticated;
GRANT SELECT ON public.admin_users TO authenticated;

CREATE POLICY "admin_users_select_own"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.is_school_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = (select auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION public.is_school_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_school_admin() TO authenticated;

-- Update login email resolver to check both teachers and admin_users
CREATE OR REPLACE FUNCTION public.resolve_login_email(p_username text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT email FROM (
    SELECT email FROM public.teachers WHERE email_prefix = lower(trim(p_username))
    UNION ALL
    SELECT email FROM public.admin_users WHERE username = lower(trim(p_username))
  ) AS matched
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.resolve_login_email(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_login_email(text) TO anon, authenticated;

-- Permissions & RLS for school_classes
ALTER TABLE public.school_classes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_classes FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_classes TO authenticated;

CREATE POLICY "school_classes_select_auth"
  ON public.school_classes FOR SELECT TO authenticated USING (true);
CREATE POLICY "school_classes_admin_insert"
  ON public.school_classes FOR INSERT TO authenticated WITH CHECK (public.is_school_admin());
CREATE POLICY "school_classes_admin_update"
  ON public.school_classes FOR UPDATE TO authenticated USING (public.is_school_admin()) WITH CHECK (public.is_school_admin());
CREATE POLICY "school_classes_admin_delete"
  ON public.school_classes FOR DELETE TO authenticated USING (public.is_school_admin());

-- Update teachers, teacher_classes, attendance_sessions, attendance_logs RLS to include Admin read/manage
DROP POLICY IF EXISTS "teachers_select_own" ON public.teachers;
CREATE POLICY "teachers_select_own_or_admin"
  ON public.teachers
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = id OR public.is_school_admin());

DROP POLICY IF EXISTS "classes_own_all" ON public.teacher_classes;
CREATE POLICY "classes_select_own_or_admin"
  ON public.teacher_classes FOR SELECT TO authenticated
  USING ((select auth.uid()) = teacher_id OR public.is_school_admin());
CREATE POLICY "classes_insert_own_or_admin"
  ON public.teacher_classes FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = teacher_id OR public.is_school_admin());
CREATE POLICY "classes_update_own_or_admin"
  ON public.teacher_classes FOR UPDATE TO authenticated
  USING ((select auth.uid()) = teacher_id OR public.is_school_admin())
  WITH CHECK ((select auth.uid()) = teacher_id OR public.is_school_admin());
CREATE POLICY "classes_delete_own_or_admin"
  ON public.teacher_classes FOR DELETE TO authenticated
  USING ((select auth.uid()) = teacher_id OR public.is_school_admin());

DROP POLICY IF EXISTS "sessions_own_all" ON public.attendance_sessions;
CREATE POLICY "sessions_select_own_or_admin"
  ON public.attendance_sessions FOR SELECT TO authenticated
  USING ((select auth.uid()) = teacher_id OR public.is_school_admin());
CREATE POLICY "sessions_write_own"
  ON public.attendance_sessions FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = teacher_id);
CREATE POLICY "sessions_update_own"
  ON public.attendance_sessions FOR UPDATE TO authenticated
  USING ((select auth.uid()) = teacher_id)
  WITH CHECK ((select auth.uid()) = teacher_id);
CREATE POLICY "sessions_delete_own"
  ON public.attendance_sessions FOR DELETE TO authenticated
  USING ((select auth.uid()) = teacher_id);

DROP POLICY IF EXISTS "logs_own_all" ON public.attendance_logs;
CREATE POLICY "logs_select_own_or_admin"
  ON public.attendance_logs FOR SELECT TO authenticated
  USING ((select auth.uid()) = teacher_id OR public.is_school_admin());
CREATE POLICY "logs_write_own"
  ON public.attendance_logs FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = teacher_id);
CREATE POLICY "logs_update_own"
  ON public.attendance_logs FOR UPDATE TO authenticated
  USING ((select auth.uid()) = teacher_id)
  WITH CHECK ((select auth.uid()) = teacher_id);
CREATE POLICY "logs_delete_own"
  ON public.attendance_logs FOR DELETE TO authenticated
  USING ((select auth.uid()) = teacher_id);

-- Update students RLS: shared roster per school_class_id
-- Read: any teacher assigned to that class + Admin
-- Write: Admin + HOMEROOM teacher assigned to that class
DROP POLICY IF EXISTS "students_own_all" ON public.students;
CREATE POLICY "students_select_class_or_admin"
  ON public.students FOR SELECT TO authenticated
  USING (
    public.is_school_admin()
    OR EXISTS (
      SELECT 1 FROM public.teacher_classes tc
      WHERE tc.teacher_id = (select auth.uid())
        AND tc.school_class_id = students.school_class_id
    )
  );
CREATE POLICY "students_insert_homeroom_or_admin"
  ON public.students FOR INSERT TO authenticated
  WITH CHECK (
    public.is_school_admin()
    OR EXISTS (
      SELECT 1 FROM public.teacher_classes tc
      WHERE tc.teacher_id = (select auth.uid())
        AND tc.school_class_id = students.school_class_id
        AND tc.context_type = 'HOMEROOM'
    )
  );
CREATE POLICY "students_update_homeroom_or_admin"
  ON public.students FOR UPDATE TO authenticated
  USING (
    public.is_school_admin()
    OR EXISTS (
      SELECT 1 FROM public.teacher_classes tc
      WHERE tc.teacher_id = (select auth.uid())
        AND tc.school_class_id = students.school_class_id
        AND tc.context_type = 'HOMEROOM'
    )
  )
  WITH CHECK (
    public.is_school_admin()
    OR EXISTS (
      SELECT 1 FROM public.teacher_classes tc
      WHERE tc.teacher_id = (select auth.uid())
        AND tc.school_class_id = students.school_class_id
        AND tc.context_type = 'HOMEROOM'
    )
  );
CREATE POLICY "students_delete_homeroom_or_admin"
  ON public.students FOR DELETE TO authenticated
  USING (
    public.is_school_admin()
    OR EXISTS (
      SELECT 1 FROM public.teacher_classes tc
      WHERE tc.teacher_id = (select auth.uid())
        AND tc.school_class_id = students.school_class_id
        AND tc.context_type = 'HOMEROOM'
    )
  );

-- Initial Admin account provisioning:
-- Create the Admin user through Supabase Auth Dashboard / Admin API using a strong password,
-- then register their UUID in public.admin_users:
--   INSERT INTO public.admin_users (user_id, username, email, full_name, school_name)
--   VALUES ('<auth-user-uuid>', '<admin-username>', '<admin-email>', 'Administrator Sekolah', '<Nama Sekolah>');
