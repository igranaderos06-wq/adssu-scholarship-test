-- Roles
CREATE TYPE public.app_role AS ENUM ('admin', 'student');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Users can view their own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all roles" ON public.user_roles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text NOT NULL DEFAULT '' CHECK (char_length(full_name) <= 120),
  student_id text UNIQUE CHECK (student_id IS NULL OR char_length(student_id) BETWEEN 4 AND 20),
  gwa numeric(3,2) CHECK (gwa IS NULL OR (gwa >= 1.00 AND gwa <= 5.00)),
  year_level smallint CHECK (year_level IS NULL OR (year_level BETWEEN 1 AND 5)),
  college text CHECK (college IS NULL OR char_length(college) <= 120),
  course text CHECK (course IS NULL OR char_length(course) <= 120),
  income_bracket text CHECK (income_bracket IS NULL OR income_bracket IN ('below_10k','10k_20k','20k_40k','40k_80k','above_80k')),
  residency text CHECK (residency IS NULL OR char_length(residency) <= 120),
  is_pwd boolean NOT NULL DEFAULT false,
  is_indigenous boolean NOT NULL DEFAULT false,
  is_working_student boolean NOT NULL DEFAULT false,
  is_solo_parent_child boolean NOT NULL DEFAULT false,
  privacy_consent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, gwa, year_level, college, course, income_bracket, residency, is_pwd, is_indigenous, is_working_student, is_solo_parent_child) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Admins can view all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can update their own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- New user: create profile + assign role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, student_id, privacy_consent_at)
  VALUES (
    NEW.id,
    NEW.email,
    left(coalesce(trim(NEW.raw_user_meta_data->>'full_name'), ''), 120),
    NULLIF(upper(trim(coalesce(NEW.raw_user_meta_data->>'student_id', ''))), ''),
    CASE WHEN (NEW.raw_user_meta_data->>'privacy_consent') = 'true' THEN now() ELSE NULL END
  );

  IF lower(NEW.email) = 'admin@adssu.edu.ph' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student');
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Scholarships
CREATE TABLE public.scholarships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 150),
  provider text NOT NULL CHECK (char_length(provider) BETWEEN 2 AND 150),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 4000),
  min_gwa numeric(3,2) CHECK (min_gwa IS NULL OR (min_gwa >= 1.00 AND min_gwa <= 5.00)),
  max_monthly_income integer CHECK (max_monthly_income IS NULL OR max_monthly_income > 0),
  allowed_year_levels smallint[] NOT NULL DEFAULT '{}',
  allowed_courses text[] NOT NULL DEFAULT '{}',
  required_categories text[] NOT NULL DEFAULT '{}',
  required_documents text[] NOT NULL DEFAULT '{}',
  slots integer NOT NULL DEFAULT 0 CHECK (slots >= 0),
  deadline date NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.scholarships TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.scholarships TO authenticated;
GRANT ALL ON public.scholarships TO service_role;
ALTER TABLE public.scholarships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users can view active scholarships" ON public.scholarships
  FOR SELECT TO authenticated USING (is_active OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert scholarships" ON public.scholarships
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update scholarships" ON public.scholarships
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete scholarships" ON public.scholarships
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER scholarships_set_updated_at BEFORE UPDATE ON public.scholarships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Sample scholarships
INSERT INTO public.scholarships (name, provider, description, min_gwa, max_monthly_income, allowed_year_levels, allowed_courses, required_categories, required_documents, slots, deadline) VALUES
('Academic Excellence Grant', 'ADSSU Office of Student Affairs and Services',
 'Recognizes consistently high-performing students in science, technology, engineering, and agriculture programs. Covers tuition and a semestral book allowance.',
 1.75, NULL, '{2,3,4}', '{"BS Information Technology","BS Computer Science","BS Civil Engineering","BS Agricultural and Biosystems Engineering","BS Agriculture"}', '{}',
 '{"Certificate of Grades (previous semester)","Certificate of Registration","Valid School ID"}', 30, '2026-12-15'),
('Financial Assistance Grant', 'ADSSU Scholarship and Grants Office',
 'Supports students from low-income families with a monthly stipend to help cover transportation, meals, and school supplies.',
 2.50, 20000, '{}', '{}', '{}',
 '{"Certificate of Indigency","Parents'' Income Tax Return or BIR Certificate of Tax Exemption","Certificate of Grades (previous semester)"}', 60, '2026-12-20'),
('Tulong Dunong Program (Sample)', 'CHED-style grant, Caraga Region (sample data)',
 'A sample grant modeled after national tertiary education assistance programs. Provides a fixed financial grant per academic year to qualified students.',
 2.25, 40000, '{}', '{}', '{}',
 '{"Certificate of Registration","Certificate of Grades (previous semester)","Proof of Family Income"}', 50, '2027-01-10'),
('PWD Support Scholarship', 'Provincial Government of Agusan del Sur (sample)',
 'Provides tuition support and an assistive learning allowance for students with disabilities.',
 2.75, NULL, '{}', '{}', '{"pwd"}',
 '{"PWD ID","Medical Certificate","Certificate of Registration"}', 15, '2027-01-15'),
('Working Student Aid', 'ADSSU Office of Student Affairs and Services',
 'Helps students who work to support their studies with a semestral cash grant and flexible campus work hours.',
 2.50, 40000, '{}', '{}', '{"working_student"}',
 '{"Certificate of Employment","Certificate of Registration","Certificate of Grades (previous semester)"}', 25, '2026-12-30'),
('Presidential Scholarship', 'Office of the University President',
 'The university''s most prestigious award for top-performing first and second year students. Full tuition, miscellaneous fees, and a monthly allowance.',
 1.45, NULL, '{1,2}', '{}', '{}',
 '{"Certificate of Grades (previous semester)","Letter of Recommendation from Dean","Personal Essay (max 500 words)"}', 10, '2026-12-05');