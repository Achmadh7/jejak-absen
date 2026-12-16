-- Unify BOTH (Wali Kelas + Guru Bidang) teachers on the same school_class_id
-- and automatically synchronize teachers.role_type from teacher_classes assignments.

-- 1. Merge existing duplicate SUBJECT rows into HOMEROOM row when on the same school_class_id
DO $$
DECLARE
  rec record;
  v_merged_subject text;
BEGIN
  FOR rec IN
    SELECT
      h.id AS homeroom_id,
      h.subject_name AS homeroom_subject,
      s.id AS subject_id,
      s.subject_name AS subject_sub
    FROM public.teacher_classes h
    JOIN public.teacher_classes s
      ON s.teacher_id = h.teacher_id
     AND s.school_class_id = h.school_class_id
     AND h.context_type = 'HOMEROOM'
     AND s.context_type = 'SUBJECT'
  LOOP
    IF rec.homeroom_subject IS NULL OR trim(rec.homeroom_subject) = '' THEN
      v_merged_subject := rec.subject_sub;
    ELSIF rec.subject_sub IS NOT NULL AND position(lower(rec.subject_sub) in lower(rec.homeroom_subject)) = 0 THEN
      v_merged_subject := rec.homeroom_subject || ', ' || rec.subject_sub;
    ELSE
      v_merged_subject := rec.homeroom_subject;
    END IF;

    UPDATE public.teacher_classes
    SET subject_name = v_merged_subject
    WHERE id = rec.homeroom_id;

    -- Move any sessions pointing to duplicate SUBJECT row into HOMEROOM row if no collision
    UPDATE public.attendance_sessions
    SET class_id = rec.homeroom_id,
        context_type = 'HOMEROOM'
    WHERE class_id = rec.subject_id
      AND NOT EXISTS (
        SELECT 1 FROM public.attendance_sessions existing
        WHERE existing.teacher_id = attendance_sessions.teacher_id
          AND existing.class_id = rec.homeroom_id
          AND existing.session_date = attendance_sessions.session_date
          AND existing.context_type = 'HOMEROOM'
      );

    DELETE FROM public.teacher_classes WHERE id = rec.subject_id;
  END LOOP;
END $$;

-- 2. Trigger function to keep teachers.role_type, homeroom_class_name, homeroom_grade synced
CREATE OR REPLACE FUNCTION public.sync_teacher_role_from_classes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_teacher_id uuid;
  v_has_homeroom boolean;
  v_has_subject boolean;
  v_homeroom_name text;
  v_homeroom_grade smallint;
  v_next_role public.teacher_role;
BEGIN
  v_teacher_id := COALESCE(NEW.teacher_id, OLD.teacher_id);

  SELECT
    EXISTS (
      SELECT 1 FROM public.teacher_classes
      WHERE teacher_id = v_teacher_id AND context_type = 'HOMEROOM'
    ),
    EXISTS (
      SELECT 1 FROM public.teacher_classes
      WHERE teacher_id = v_teacher_id
        AND (context_type = 'SUBJECT' OR (context_type = 'HOMEROOM' AND COALESCE(trim(subject_name), '') <> ''))
    )
  INTO v_has_homeroom, v_has_subject;

  IF v_has_homeroom AND v_has_subject THEN
    v_next_role := 'BOTH';
  ELSIF v_has_homeroom THEN
    v_next_role := 'HOMEROOM';
  ELSIF v_has_subject THEN
    v_next_role := 'SUBJECT';
  ELSE
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT class_name, grade_level
  INTO v_homeroom_name, v_homeroom_grade
  FROM public.teacher_classes
  WHERE teacher_id = v_teacher_id AND context_type = 'HOMEROOM'
  ORDER BY grade_level ASC, class_name ASC
  LIMIT 1;

  UPDATE public.teachers
  SET
    role_type = v_next_role,
    homeroom_class_name = v_homeroom_name,
    homeroom_grade = v_homeroom_grade
  WHERE id = v_teacher_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION public.sync_teacher_role_from_classes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_teacher_role_from_classes ON public.teacher_classes;
CREATE TRIGGER trg_sync_teacher_role_from_classes
  AFTER INSERT OR UPDATE OF context_type, subject_name, class_name, grade_level OR DELETE
  ON public.teacher_classes
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_teacher_role_from_classes();
