-- Update default and existing school name to SDS KUSUMA BANGSA II
ALTER TABLE public.teachers
  ALTER COLUMN school_name SET DEFAULT 'SDS KUSUMA BANGSA II';

ALTER TABLE public.admin_users
  ALTER COLUMN school_name SET DEFAULT 'SDS KUSUMA BANGSA II';

UPDATE public.teachers
SET school_name = 'SDS KUSUMA BANGSA II'
WHERE school_name IN ('SDN 01 Harapan Bangsa', 'SD Negeri 1 Harapan Bangsa', 'SD Negeri Nusantara');

UPDATE public.admin_users
SET school_name = 'SDS KUSUMA BANGSA II'
WHERE school_name IN ('SDN 01 Harapan Bangsa', 'SD Negeri 1 Harapan Bangsa', 'SD Negeri Nusantara');
