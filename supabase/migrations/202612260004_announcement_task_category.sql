-- Allow teachers and admins to publish TUGAS items with an optional due date.
ALTER TABLE public.school_announcements
  DROP CONSTRAINT IF EXISTS school_announcements_category_check;

ALTER TABLE public.school_announcements
  ADD CONSTRAINT school_announcements_category_check
  CHECK (category IN ('INFO', 'TUGAS', 'KEGIATAN', 'LIBUR', 'PENTING'));

ALTER TABLE public.school_announcements
  ADD COLUMN IF NOT EXISTS due_date date;
