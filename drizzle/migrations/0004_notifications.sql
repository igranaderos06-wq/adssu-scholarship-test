CREATE TYPE public.notification_kind AS ENUM ('status_change', 'deadline_reminder');

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind public.notification_kind NOT NULL,
  title text NOT NULL CHECK (char_length(title) <= 250),
  body text CHECK (body IS NULL OR char_length(body) <= 2500),
  application_id uuid REFERENCES public.applications(id) ON DELETE CASCADE,
  scholarship_id uuid REFERENCES public.scholarships(id) ON DELETE CASCADE,
  status public.application_status,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_created_idx ON public.notifications(user_id, created_at DESC);
CREATE UNIQUE INDEX notifications_user_dedupe_idx ON public.notifications(user_id, dedupe_key) WHERE dedupe_key IS NOT NULL;

GRANT SELECT, DELETE ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own notifications" ON public.notifications
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users mark own notifications read" ON public.notifications
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own notifications" ON public.notifications
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Status-change notifications
CREATE OR REPLACE FUNCTION public.notify_application_status()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  sname text;
  t text;
  b text;
BEGIN
  IF NEW.status = 'draft' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IS NOT DISTINCT FROM NEW.status THEN RETURN NEW; END IF;

  SELECT name INTO sname FROM public.scholarships WHERE id = NEW.scholarship_id;
  sname := coalesce(sname, 'your scholarship');

  CASE NEW.status
    WHEN 'submitted' THEN
      t := 'Application submitted: ' || sname;
      b := 'Your application was sent to the scholarship office. We will let you know when it is reviewed.';
    WHEN 'under_review' THEN
      t := 'Under review: ' || sname;
      b := 'The scholarship office is now reviewing your application and documents.';
    WHEN 'needs_revision' THEN
      t := 'Revision requested: ' || sname;
      b := 'Please update your application and submit it again.';
    WHEN 'approved' THEN
      t := 'Approved: ' || sname;
      b := 'Congratulations! Your application was approved.';
    WHEN 'rejected' THEN
      t := 'Not approved: ' || sname;
      b := 'Your application was not approved this time.';
    ELSE
      RETURN NEW;
  END CASE;

  IF NEW.status IN ('needs_revision', 'approved', 'rejected') AND NEW.admin_remarks IS NOT NULL THEN
    b := b || ' Remarks: ' || left(NEW.admin_remarks, 1000);
  END IF;

  INSERT INTO public.notifications (user_id, kind, title, body, application_id, scholarship_id, status)
  VALUES (NEW.user_id, 'status_change', left(t, 250), b, NEW.id, NEW.scholarship_id, NEW.status);
  RETURN NEW;
END;
$$;

CREATE TRIGGER applications_notify_status AFTER INSERT OR UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.notify_application_status();

-- Deadline reminders for the signed-in student (idempotent: one per scholarship per 7-day and 1-day window)
CREATE OR REPLACE FUNCTION public.sync_deadline_reminders()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'Asia/Manila')::date;
  n integer;
BEGIN
  IF uid IS NULL OR public.has_role(uid, 'admin') THEN
    RETURN 0;
  END IF;

  INSERT INTO public.notifications (user_id, kind, title, body, scholarship_id, application_id, dedupe_key)
  SELECT uid,
    'deadline_reminder',
    left(CASE
      WHEN s.deadline - today = 0 THEN s.name || ' closes today'
      WHEN s.deadline - today = 1 THEN s.name || ' closes tomorrow'
      ELSE s.name || ' closes in ' || (s.deadline - today) || ' days'
    END, 250),
    CASE
      WHEN a.status = 'draft' THEN 'Your draft is not submitted yet. Finish and submit it before ' || to_char(s.deadline, 'FMMonth FMDD, YYYY') || '.'
      WHEN a.status = 'needs_revision' THEN 'Update and resubmit your application before ' || to_char(s.deadline, 'FMMonth FMDD, YYYY') || '.'
      ELSE 'You are eligible for this scholarship. Apply before ' || to_char(s.deadline, 'FMMonth FMDD, YYYY') || '.'
    END,
    s.id,
    a.id,
    'deadline:' || s.id || ':' || CASE WHEN s.deadline - today <= 1 THEN '1d' ELSE '7d' END
  FROM public.scholarships s
  LEFT JOIN public.applications a ON a.scholarship_id = s.id AND a.user_id = uid
  WHERE s.is_active
    AND s.deadline - today BETWEEN 0 AND 7
    AND ((a.id IS NULL AND public.is_eligible(uid, s.id)) OR a.status IN ('draft', 'needs_revision'))
  ON CONFLICT (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;

  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.sync_deadline_reminders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_deadline_reminders() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_application_status() FROM PUBLIC, anon, authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;