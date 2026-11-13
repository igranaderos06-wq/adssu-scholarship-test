CREATE OR REPLACE FUNCTION public.is_eligible(_user_id uuid, _scholarship_id uuid)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  p public.profiles%ROWTYPE;
  s public.scholarships%ROWTYPE;
  bracket_max numeric;
BEGIN
  -- Only the student themself (or an admin) may check a given student's eligibility
  IF auth.uid() IS DISTINCT FROM _user_id AND NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN false;
  END IF;

  SELECT * INTO p FROM public.profiles WHERE id = _user_id;
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT * INTO s FROM public.scholarships WHERE id = _scholarship_id;
  IF NOT FOUND THEN RETURN false; END IF;

  IF s.min_gwa IS NOT NULL AND (p.gwa IS NULL OR p.gwa > s.min_gwa) THEN RETURN false; END IF;

  IF s.max_monthly_income IS NOT NULL THEN
    bracket_max := CASE p.income_bracket
      WHEN 'below_10k' THEN 10000 WHEN '10k_20k' THEN 20000 WHEN '20k_40k' THEN 40000
      WHEN '40k_80k' THEN 80000 ELSE NULL END;
    IF bracket_max IS NULL OR bracket_max > s.max_monthly_income THEN RETURN false; END IF;
  END IF;

  IF cardinality(s.allowed_year_levels) > 0 AND (p.year_level IS NULL OR NOT (p.year_level = ANY(s.allowed_year_levels))) THEN RETURN false; END IF;
  IF cardinality(s.allowed_courses) > 0 AND (p.course IS NULL OR NOT (p.course = ANY(s.allowed_courses))) THEN RETURN false; END IF;

  IF cardinality(s.required_categories) > 0 AND NOT (
       ('pwd' = ANY(s.required_categories) AND p.is_pwd)
    OR ('indigenous' = ANY(s.required_categories) AND p.is_indigenous)
    OR ('working_student' = ANY(s.required_categories) AND p.is_working_student)
    OR ('solo_parent_child' = ANY(s.required_categories) AND p.is_solo_parent_child)
  ) THEN RETURN false; END IF;

  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_eligible(uuid, uuid) FROM anon;