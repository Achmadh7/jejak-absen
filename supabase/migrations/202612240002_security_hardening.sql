-- Security Hardening Migration: SEC-01, SEC-03, SEC-05
-- Applies:
--   1. Single HOMEROOM teacher per school_class + block non-admin HOMEROOM self-assignment (SEC-01)
--   2. Column-level UPDATE restriction on public.teachers + cross-table username collision guard (SEC-03)
--   3. Revoke public/anon/authenticated EXECUTE on resolve_login_email RPC (SEC-05)

-- =========================================================================
-- SEC-01: Enforce 1 HOMEROOM teacher per school_class & block self-assign
-- =========================================================================
CREATE UNIQUE INDEX IF NOT EXISTS uq_teacher_classes_single_homeroom
  ON public.teacher_classes (school_class_id)
  WHERE context_type = 'HOMEROOM';

DROP POLICY IF EXISTS "classes_insert_own_or_admin" ON public.teacher_classes;
CREATE POLICY "classes_insert_own_or_admin"
  ON public.teacher_classes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_school_admin()
    OR (
      (select auth.uid()) = teacher_id
      AND context_type = 'SUBJECT'
    )
  );

DROP POLICY IF EXISTS "classes_update_own_or_admin" ON public.teacher_classes;
CREATE POLICY "classes_update_own_or_admin"
  ON public.teacher_classes
  FOR UPDATE
  TO authenticated
  USING (
    public.is_school_admin()
    OR (
      (select auth.uid()) = teacher_id
      AND context_type = 'SUBJECT'
    )
  )
  WITH CHECK (
    public.is_school_admin()
    OR (
      (select auth.uid()) = teacher_id
      AND context_type = 'SUBJECT'
    )
  );

DROP POLICY IF EXISTS "classes_delete_own_or_admin" ON public.teacher_classes;
CREATE POLICY "classes_delete_own_or_admin"
  ON public.teacher_classes
  FOR DELETE
  TO authenticated
  USING (
    public.is_school_admin()
    OR (
      (select auth.uid()) = teacher_id
      AND context_type = 'SUBJECT'
    )
  );

-- =========================================================================
-- SEC-03: Restrict direct UPDATE on public.teachers to safe profile columns
-- =========================================================================
REVOKE UPDATE ON public.teachers FROM authenticated;
GRANT UPDATE (name, school_name, phone_number, late_cutoff_time, wa_mode)
  ON public.teachers
  TO authenticated;

-- Cross-table username uniqueness guard so teachers/parents can never shadow an admin username
CREATE OR REPLACE FUNCTION public.prevent_admin_username_shadow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_candidate text;
BEGIN
  IF TG_TABLE_NAME = 'teachers' THEN
    v_candidate := lower(trim(coalesce(NEW.email_prefix, '')));
  ELSE
    v_candidate := lower(trim(coalesce(NEW.username, '')));
  END IF;

  IF v_candidate <> '' AND EXISTS (
    SELECT 1 FROM public.admin_users WHERE lower(trim(username)) = v_candidate
  ) THEN
    RAISE EXCEPTION 'Username tidak tersedia.';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_admin_username_shadow() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_teachers_no_admin_shadow ON public.teachers;
CREATE TRIGGER trg_teachers_no_admin_shadow
  BEFORE INSERT OR UPDATE OF email_prefix
  ON public.teachers
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_admin_username_shadow();

DROP TRIGGER IF EXISTS trg_parent_users_no_admin_shadow ON public.parent_users;
CREATE TRIGGER trg_parent_users_no_admin_shadow
  BEFORE INSERT OR UPDATE OF username
  ON public.parent_users
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_admin_username_shadow();

-- =========================================================================
-- SEC-05: Lock resolve_login_email RPC strictly to service_role
-- Also query admin_users FIRST as defense-in-depth against username shadowing
-- =========================================================================
CREATE OR REPLACE FUNCTION public.resolve_login_email(p_username text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT email FROM (
    SELECT email, 1 AS prio FROM public.admin_users WHERE username = lower(trim(p_username))
    UNION ALL
    SELECT email, 2 AS prio FROM public.teachers WHERE email_prefix = lower(trim(p_username))
    UNION ALL
    SELECT email, 3 AS prio FROM public.parent_users WHERE username = lower(trim(p_username))
  ) AS matched
  ORDER BY prio ASC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.resolve_login_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_login_email(text) TO service_role;
