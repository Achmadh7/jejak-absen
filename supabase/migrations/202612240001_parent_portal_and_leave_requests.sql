-- Parent Portal (Wali Murid), Leave Requests (Izin/Sakit), School Announcements, and Teacher WA Phone

-- 1. Optional WhatsApp contact number for teachers so parents can reach them directly
ALTER TABLE public.teachers
  ADD COLUMN IF NOT EXISTS phone_number text NOT NULL DEFAULT '';

-- 2. Parent accounts table (strictly 1 account = 1 student via UNIQUE student_id)
CREATE TABLE IF NOT EXISTS public.parent_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id uuid NOT NULL UNIQUE REFERENCES public.students(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  phone_number text NOT NULL DEFAULT '',
  is_default_password boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_parent_users_student_id
  ON public.parent_users(student_id);

-- 3. Leave requests submitted by parents for Sakit (S) / Izin (I)
CREATE TABLE IF NOT EXISTS public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL REFERENCES public.parent_users(user_id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  school_class_id uuid NOT NULL REFERENCES public.school_classes(id) ON DELETE CASCADE,
  request_date date NOT NULL,
  status public.attendance_status NOT NULL CHECK (status IN ('S', 'I')),
  reason text NOT NULL,
  review_status text NOT NULL DEFAULT 'PENDING' CHECK (review_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by_teacher_id uuid REFERENCES public.teachers(id) ON DELETE SET NULL,
  review_note text NOT NULL DEFAULT '',
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_leave_request_student_date UNIQUE (student_id, request_date)
);

CREATE INDEX IF NOT EXISTS idx_leave_requests_class_status
  ON public.leave_requests(school_class_id, review_status, request_date DESC);

CREATE INDEX IF NOT EXISTS idx_leave_requests_student_date
  ON public.leave_requests(student_id, request_date DESC);

-- 4. School announcements / notifications feed
CREATE TABLE IF NOT EXISTS public.school_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  category text NOT NULL DEFAULT 'INFO' CHECK (category IN ('INFO', 'KEGIATAN', 'LIBUR', 'PENTING')),
  target_school_class_id uuid REFERENCES public.school_classes(id) ON DELETE CASCADE,
  created_by_admin_id uuid REFERENCES public.admin_users(user_id) ON DELETE SET NULL,
  created_by_teacher_id uuid REFERENCES public.teachers(id) ON DELETE SET NULL,
  is_pinned boolean NOT NULL DEFAULT false,
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_published
  ON public.school_announcements(is_pinned DESC, published_at DESC);

-- 5. Enable RLS & least-privilege grants
ALTER TABLE public.parent_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_announcements ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.parent_users FROM anon, authenticated;
REVOKE ALL ON public.leave_requests FROM anon, authenticated;
REVOKE ALL ON public.school_announcements FROM anon, authenticated;

GRANT SELECT ON public.parent_users TO authenticated;
GRANT SELECT ON public.leave_requests TO authenticated;
GRANT SELECT ON public.school_announcements TO authenticated;

CREATE POLICY "parent_users_select_own_or_admin"
  ON public.parent_users
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id OR public.is_school_admin());

CREATE POLICY "leave_requests_select_scoped"
  ON public.leave_requests
  FOR SELECT
  TO authenticated
  USING (
    public.is_school_admin()
    OR (select auth.uid()) = parent_id
    OR EXISTS (
      SELECT 1 FROM public.teacher_classes tc
      WHERE tc.teacher_id = (select auth.uid())
        AND tc.school_class_id = leave_requests.school_class_id
        AND tc.context_type = 'HOMEROOM'
    )
  );

CREATE POLICY "school_announcements_select_scoped"
  ON public.school_announcements
  FOR SELECT
  TO authenticated
  USING (
    public.is_school_admin()
    OR target_school_class_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.teacher_classes tc
      WHERE tc.teacher_id = (select auth.uid())
        AND tc.school_class_id = school_announcements.target_school_class_id
    )
    OR EXISTS (
      SELECT 1 FROM public.parent_users pu
      JOIN public.students s ON s.id = pu.student_id
      WHERE pu.user_id = (select auth.uid())
        AND s.school_class_id = school_announcements.target_school_class_id
    )
  );

-- 6. Helper function to check whether the current user is a parent account
CREATE OR REPLACE FUNCTION public.is_parent_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.parent_users
    WHERE user_id = (select auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION public.is_parent_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_parent_user() TO authenticated;

-- 7. Extend resolve_login_email to support teachers, admin_users, and parent_users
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
    UNION ALL
    SELECT email FROM public.parent_users WHERE username = lower(trim(p_username))
  ) AS matched
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.resolve_login_email(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_login_email(text) TO anon, authenticated;
