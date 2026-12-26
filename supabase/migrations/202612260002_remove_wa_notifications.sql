-- Drop unused WhatsApp notification & gateway schema.
-- Apply ONLY after deploying the updated web app and Android APK that stop reading/writing these columns.
-- Note: students.parent_wa_number and teachers.phone_number are preserved (used for parent verification and contact info).

DROP TABLE IF EXISTS public.teacher_private_settings;

ALTER TABLE public.teachers
  DROP COLUMN IF EXISTS wa_mode;

REVOKE UPDATE ON public.teachers FROM authenticated;
GRANT UPDATE (name, school_name, phone_number, late_cutoff_time)
  ON public.teachers TO authenticated;

ALTER TABLE public.attendance_logs
  DROP COLUMN IF EXISTS wa_status;

DROP TYPE IF EXISTS public.wa_notify_status;
