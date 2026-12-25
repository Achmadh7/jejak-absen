-- Portal-scoped username namespaces:
-- Allow Admin, Teacher, and Parent portals to use the same display username
-- (e.g., direct person name) while keeping Supabase auth.users.email unique per user.
-- Login API enforces strict portal scoping (!isAndroidApp -> admin_users,
-- TEACHER -> teachers, PARENT -> parent_users) plus post-auth role verification.

DROP TRIGGER IF EXISTS trg_teachers_no_admin_shadow ON public.teachers;
DROP TRIGGER IF EXISTS trg_parent_users_no_admin_shadow ON public.parent_users;
DROP FUNCTION IF EXISTS public.prevent_admin_username_shadow();
