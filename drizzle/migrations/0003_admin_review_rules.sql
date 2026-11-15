CREATE OR REPLACE FUNCTION public.applications_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  is_admin boolean := public.has_role(auth.uid(), 'admin');
  dl date;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.user_id := OLD.user_id;
    NEW.scholarship_id := OLD.scholarship_id;
    NEW.created_at := OLD.created_at;
  END IF;

  IF NOT is_admin THEN
    IF TG_OP = 'INSERT' THEN
      NEW.admin_remarks := NULL;
    ELSE
      NEW.admin_remarks := OLD.admin_remarks;
    END IF;

    IF NEW.status NOT IN ('draft','submitted') THEN
      RAISE EXCEPTION 'Students can only save drafts or submit applications';
    END IF;

    IF NOT public.is_eligible(NEW.user_id, NEW.scholarship_id) THEN
      RAISE EXCEPTION 'You are not eligible for this scholarship based on your profile';
    END IF;

    SELECT deadline INTO dl FROM public.scholarships WHERE id = NEW.scholarship_id;
    IF NEW.status = 'submitted' AND dl < current_date THEN
      RAISE EXCEPTION 'The application deadline has passed';
    END IF;
  ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status NOT IN ('submitted','under_review') THEN
      RAISE EXCEPTION 'Only submitted or under-review applications can be reviewed';
    END IF;
    IF NEW.status NOT IN ('under_review','needs_revision','approved','rejected') THEN
      RAISE EXCEPTION 'Invalid review decision';
    END IF;
    IF NEW.status = 'under_review' AND OLD.status <> 'submitted' THEN
      RAISE EXCEPTION 'Application is already under review';
    END IF;
    NEW.admin_remarks := NULLIF(btrim(NEW.admin_remarks), '');
    IF NEW.status IN ('needs_revision','rejected') AND NEW.admin_remarks IS NULL THEN
      RAISE EXCEPTION 'Remarks are required when rejecting or requesting a revision';
    END IF;
    IF length(NEW.admin_remarks) > 1000 THEN
      RAISE EXCEPTION 'Remarks must be 1000 characters or fewer';
    END IF;
  END IF;

  IF NEW.status = 'submitted' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'submitted') THEN
    NEW.submitted_at := now();
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;