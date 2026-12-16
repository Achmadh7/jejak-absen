-- Tighten teachers privacy for username + password login:
-- Close public anon directory reads and expose only an exact-match email resolver RPC.

REVOKE SELECT ON public.teachers FROM anon;
DROP POLICY IF EXISTS "teachers_select_directory" ON public.teachers;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'teachers'
      AND policyname = 'teachers_select_own'
  ) THEN
    CREATE POLICY "teachers_select_own"
      ON public.teachers
      FOR SELECT
      TO authenticated
      USING ((select auth.uid()) = id);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.resolve_login_email(p_username text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT email
  FROM public.teachers
  WHERE email_prefix = lower(trim(p_username))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.resolve_login_email(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_login_email(text) TO anon, authenticated;
