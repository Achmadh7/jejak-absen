-- Clear seeded dummy students so teachers start with clean classes for real school rosters.
DELETE FROM public.attendance_logs;
DELETE FROM public.attendance_sessions;
DELETE FROM public.students;
