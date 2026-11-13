CREATE TYPE public.application_status AS ENUM ('draft','submitted','under_review','needs_revision','approved','rejected');

-- Server-side eligibility check (mirrors the client matching rules)
CREATE OR REPLACE FUNCTION public.is_eligible(_user_id uuid, _scholarship_id uuid)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  p public.profiles%ROWTYPE;
  s public.scholarships%ROWTYPE;
  bracket_max numeric;
BEGIN
  SELECT * INTO p FROM public.profiles WHERE id = _user_id;
  SELECT * INTO s FROM public.scholarships WHERE id = _scholarship_id;
  IF NOT FOUND OR p.id IS NULL THEN RETURN false; END IF;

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

-- Applications
CREATE TABLE public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  scholarship_id uuid NOT NULL REFERENCES public.scholarships(id) ON DELETE CASCADE,
  status public.application_status NOT NULL DEFAULT 'draft',
  student_note text CHECK (student_note IS NULL OR char_length(student_note) <= 1000),
  admin_remarks text CHECK (admin_remarks IS NULL OR char_length(admin_remarks) <= 2000),
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, scholarship_id)
);
CREATE INDEX applications_user_idx ON public.applications(user_id);
CREATE INDEX applications_scholarship_idx ON public.applications(scholarship_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.applications TO authenticated;
GRANT ALL ON public.applications TO service_role;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students view own applications" ON public.applications
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins view all applications" ON public.applications
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Students create own applications" ON public.applications
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND status IN ('draft','submitted'));
CREATE POLICY "Students update own editable applications" ON public.applications
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND status IN ('draft','needs_revision'))
  WITH CHECK (auth.uid() = user_id AND status IN ('draft','submitted'));
CREATE POLICY "Admins update applications" ON public.applications
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Students delete own drafts" ON public.applications
  FOR DELETE TO authenticated USING (auth.uid() = user_id AND status = 'draft');

-- Guard: students can only draft/submit, only when eligible and before the deadline; they cannot set admin remarks
CREATE OR REPLACE FUNCTION public.applications_guard()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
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
  END IF;

  IF NEW.status = 'submitted' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'submitted') THEN
    NEW.submitted_at := now();
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER applications_guard_trg BEFORE INSERT OR UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.applications_guard();

-- Status history (timeline)
CREATE TABLE public.application_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  status public.application_status NOT NULL,
  note text,
  changed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX app_history_application_idx ON public.application_status_history(application_id);

GRANT SELECT ON public.application_status_history TO authenticated;
GRANT ALL ON public.application_status_history TO service_role;
ALTER TABLE public.application_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students view own application history" ON public.application_status_history
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.user_id = auth.uid())
  );
CREATE POLICY "Admins view all application history" ON public.application_status_history
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.log_application_status()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.application_status_history (application_id, status, note, changed_by)
    VALUES (NEW.id, NEW.status,
      CASE WHEN NEW.status IN ('needs_revision','approved','rejected') THEN NEW.admin_remarks ELSE NULL END,
      auth.uid());
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER applications_log_status AFTER INSERT OR UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.log_application_status();

-- Uploaded documents metadata
CREATE TABLE public.application_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  requirement text NOT NULL CHECK (char_length(requirement) BETWEEN 1 AND 200),
  file_path text NOT NULL CHECK (char_length(file_path) <= 500),
  file_name text NOT NULL CHECK (char_length(file_name) <= 255),
  mime_type text NOT NULL CHECK (mime_type IN ('application/pdf','image/jpeg','image/png')),
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id, requirement)
);

GRANT SELECT, INSERT, DELETE ON public.application_documents TO authenticated;
GRANT ALL ON public.application_documents TO service_role;
ALTER TABLE public.application_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students view own documents" ON public.application_documents
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins view all documents" ON public.application_documents
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Students add documents to own editable applications" ON public.application_documents
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = user_id
    AND file_path LIKE auth.uid()::text || '/%'
    AND EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.user_id = auth.uid() AND a.status IN ('draft','needs_revision'))
  );
CREATE POLICY "Students remove documents from own editable applications" ON public.application_documents
  FOR DELETE TO authenticated USING (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.user_id = auth.uid() AND a.status IN ('draft','needs_revision'))
  );

-- Storage policies for the private "application-documents" bucket (path: <user_id>/<application_id>/<file>)
CREATE POLICY "Students upload own application files" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'application-documents' AND (storage.foldername(name))[1] = auth.uid()::text
  );
CREATE POLICY "Students read own application files" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'application-documents' AND (storage.foldername(name))[1] = auth.uid()::text
  );
CREATE POLICY "Students delete own application files" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'application-documents' AND (storage.foldername(name))[1] = auth.uid()::text
  );
CREATE POLICY "Admins read all application files" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'application-documents' AND public.has_role(auth.uid(), 'admin')
  );