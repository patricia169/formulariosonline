-- Google connection per user: tokens are server-only (no authenticated grant on the token table)
CREATE TABLE public.google_connections (
  user_id uuid PRIMARY KEY,
  google_email text,
  refresh_token_ciphertext text NOT NULL,
  scopes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active', -- active | expired | revoked
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.google_connections TO service_role;
ALTER TABLE public.google_connections ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.google_form_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  google_form_id text NOT NULL,
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  structure jsonb NOT NULL DEFAULT '{}'::jsonb,
  revision_id text,
  pending_structure jsonb,
  auto_sync boolean NOT NULL DEFAULT true,
  last_synced_at timestamptz,
  last_response_time timestamptz,
  last_error text,
  response_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, google_form_id)
);
GRANT SELECT, UPDATE, DELETE ON public.google_form_links TO authenticated;
GRANT ALL ON public.google_form_links TO service_role;
ALTER TABLE public.google_form_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own links select" ON public.google_form_links FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "own links update" ON public.google_form_links FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own links delete" ON public.google_form_links FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.google_form_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  link_id uuid NOT NULL REFERENCES public.google_form_links(id) ON DELETE CASCADE,
  google_form_id text NOT NULL,
  google_response_id text NOT NULL,
  respondent_email text,
  created_time timestamptz,
  last_submitted_time timestamptz,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  imported_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (google_form_id, google_response_id, user_id)
);
CREATE INDEX google_form_responses_link_idx ON public.google_form_responses (link_id, last_submitted_time DESC);
CREATE INDEX google_form_responses_user_idx ON public.google_form_responses (user_id);
GRANT SELECT ON public.google_form_responses TO authenticated;
GRANT ALL ON public.google_form_responses TO service_role;
ALTER TABLE public.google_form_responses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own responses select" ON public.google_form_responses FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.google_sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  link_id uuid REFERENCES public.google_form_links(id) ON DELETE CASCADE,
  trigger text NOT NULL, -- manual | auto | import
  status text NOT NULL, -- success | error
  imported_count integer NOT NULL DEFAULT 0,
  message text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX google_sync_runs_user_idx ON public.google_sync_runs (user_id, started_at DESC);
CREATE INDEX google_sync_runs_link_idx ON public.google_sync_runs (link_id);
GRANT SELECT ON public.google_sync_runs TO authenticated;
GRANT ALL ON public.google_sync_runs TO service_role;
ALTER TABLE public.google_sync_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own runs select" ON public.google_sync_runs FOR SELECT TO authenticated USING (user_id = (select auth.uid()));