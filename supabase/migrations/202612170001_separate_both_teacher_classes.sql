-- Separate HOMEROOM (Wali Kelas) and SUBJECT (Guru Bidang) assignments for BOTH teachers
-- so attendance data, sessions, and exports are strictly isolated between both roles.

-- 1. Update role-sync trigger function first so HOMEROOM checks context_type='HOMEROOM'
-- and SUBJECT checks context_type='SUBJECT' independently.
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
      WHERE teacher_id = v_teacher_id AND context_type = 'SUBJECT'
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

-- 2. Split any previously merged HOMEROOM + subject_name rows into separate HOMEROOM and SUBJECT rows
DO $$
DECLARE
  rec record;
BEGIN
  FOR rec IN
    SELECT id, teacher_id, school_class_id, grade_level, class_name, subject_name
    FROM public.teacher_classes
    WHERE context_type = 'HOMEROOM'
      AND COALESCE(trim(subject_name), '') <> ''
  LOOP
    INSERT INTO public.teacher_classes (
      teacher_id, school_class_id, grade_level, class_name, subject_name, context_type
    )
    SELECT
      rec.teacher_id,
      rec.school_class_id,
      rec.grade_level,
      rec.class_name,
      trim(rec.subject_name),
      'SUBJECT'::public.session_context
    WHERE NOT EXISTS (
      SELECT 1 FROM public.teacher_classes existing
      WHERE existing.teacher_id = rec.teacher_id
        AND existing.school_class_id = rec.school_class_id
        AND existing.context_type = 'SUBJECT'
        AND COALESCE(lower(trim(existing.subject_name)), '') = lower(trim(rec.subject_name))
    );

    UPDATE public.teacher_classes
    SET subject_name = NULL
    WHERE id = rec.id;
  END LOOP;
END $$;

-- 3. Prevent exact duplicate assignments while allowing separate HOMEROOM & SUBJECT on same class
CREATE UNIQUE INDEX IF NOT EXISTS uq_teacher_classes_assignment
  ON public.teacher_classes (
    teacher_id,
    school_class_id,
    context_type,
    COALESCE(lower(trim(subject_name)), '')
  );
