-- Performance indexes for hot school-wide and per-class queries
CREATE INDEX IF NOT EXISTS idx_sessions_date
  ON public.attendance_sessions(session_date);

CREATE INDEX IF NOT EXISTS idx_students_active_class_order
  ON public.students(school_class_id, is_active, grade_level, full_name);
