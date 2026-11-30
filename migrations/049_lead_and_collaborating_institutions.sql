-- ============================================================
-- Migration: 049_lead_and_collaborating_institutions.sql
-- Collaborating organisation -> lead institution -> REMA.
--
-- Agreed with REMA's M&E team (30 Nov 2026):
--   * "Reporting stakeholder" becomes the Collaborating Organization;
--     each report also names one Lead Institution.
--   * Leads of a target are those of the NBSAP 2025-2030 sectoral action
--     plans (Tables 5-11, migration 048); targets the plans give no lead
--     (13, 18) take the lead of the Monitoring Framework sheet.
--   * The collaborator's report goes to its lead institution, which
--     validates it and passes it to REMA (the M02 "institution" stage now
--     acts on the lead institution).
--   * A lead institution may report alone (collaborator = lead).
--   * An organisation not in the list ("Other") is entered by the lead
--     institution's staff, with the organisation's name.
--   * Districts lead every district report.
--
--   1. nbsap_target_leads: the leads per target (admin-maintained).
--   2. toolkit_reports.lead_institution_id + collaborator_other; resolved
--      and checked by the database on submission.
--   3. Validation: can_act_at_stage / can_read_as_validator take the lead;
--      review_report and the validator read policy use it.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.nbsap_sector_activities') IS NULL THEN
    RAISE EXCEPTION 'Migration 049 needs 048 (NBSAP links). Apply 037-048 first.';
  END IF;
END $$;

-- ============================================================
-- 1. LEADS PER TARGET
-- ============================================================

CREATE TABLE IF NOT EXISTS public.nbsap_target_leads (
  target_id      INTEGER NOT NULL REFERENCES public.nbsap_targets(id) ON DELETE CASCADE,
  institution_id INTEGER NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  source         TEXT NOT NULL,
  PRIMARY KEY (target_id, institution_id)
);

COMMENT ON TABLE public.nbsap_target_leads IS
'Lead institutions per national target: NBSAP 2025-2030 sectoral action plans (lead organisations of the activities serving the target); where the plans name none, the lead of the Monitoring Framework reference sheet. REMA administrators may correct it.';

INSERT INTO public.nbsap_target_leads (target_id, institution_id, source)
SELECT r.target_id, r.institution_id, 'NBSAP 2025-2030 sectoral action plans'
FROM public.v_institution_nbsap_roles r
WHERE r.role = 'lead'
ON CONFLICT DO NOTHING;

-- Targets with no lead in the sectoral plans: the Framework sheet's lead.
INSERT INTO public.nbsap_target_leads (target_id, institution_id, source)
SELECT s.nbsap_target_id, i.id, 'Monitoring Framework (May 2026) 5.10 reference sheet'
FROM public.target_reference_sheets s
CROSS JOIN LATERAL unnest(string_to_array(s.lead, ',')) AS l(name)
JOIN public.institutions i ON i.code = CASE TRIM(l.name)
       WHEN 'Ministry of Environment' THEN 'MoE'
       WHEN 'Ministry of Finance' THEN 'MINECOFIN'
       WHEN 'Ministry of Education' THEN 'MINEDUC'
       WHEN 'City of Kigali' THEN 'Kigali City'
       WHEN 'FONERWA' THEN 'RGF'
       ELSE TRIM(l.name) END
WHERE NOT EXISTS (SELECT 1 FROM public.nbsap_target_leads x WHERE x.target_id = s.nbsap_target_id)
ON CONFLICT DO NOTHING;

CREATE OR REPLACE VIEW public.v_target_leads
WITH (security_invoker = true) AS
SELECT l.target_id, i.id AS institution_id, i.code, i.name, l.source
FROM public.nbsap_target_leads l
JOIN public.institutions i ON i.id = l.institution_id;

GRANT SELECT ON public.v_target_leads TO authenticated;

ALTER TABLE public.nbsap_target_leads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Signed-in users read nbsap_target_leads" ON public.nbsap_target_leads;
CREATE POLICY "Signed-in users read nbsap_target_leads" ON public.nbsap_target_leads
  FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Admins maintain nbsap_target_leads" ON public.nbsap_target_leads;
CREATE POLICY "Admins maintain nbsap_target_leads" ON public.nbsap_target_leads
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP TRIGGER IF EXISTS audit_nbsap_target_leads ON public.nbsap_target_leads;
CREATE TRIGGER audit_nbsap_target_leads AFTER INSERT OR UPDATE OR DELETE ON public.nbsap_target_leads
  FOR EACH ROW EXECUTE FUNCTION public.audit_row_change();

-- ============================================================
-- 2. LEAD AND COLLABORATOR ON REPORTS
-- ============================================================

ALTER TABLE public.toolkit_reports
  ADD COLUMN IF NOT EXISTS lead_institution_id INTEGER REFERENCES public.institutions(id),
  ADD COLUMN IF NOT EXISTS collaborator_other  TEXT;

COMMENT ON COLUMN public.toolkit_reports.institution_id IS
'The collaborating organisation (the reporting institution). For an organisation not in the list, the lead institution whose staff entered the report.';
COMMENT ON COLUMN public.toolkit_reports.lead_institution_id IS
'Lead institution of the report (migration 049): validates it before REMA. District reports: District Authorities.';
COMMENT ON COLUMN public.toolkit_reports.collaborator_other IS
'Name of a collaborating organisation not in the institutions list (entered by the lead institution).';

-- Runs after aa_resolve_report_scope (alphabetical), before the workflow.
CREATE OR REPLACE FUNCTION public.resolve_report_lead()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_covers BOOLEAN := FALSE;
  v_code   TEXT := NULLIF(TRIM(NEW.form_data->>'lead_institution'), '');
  v_lead   INTEGER;
  v_leads  TEXT;
BEGIN
  SELECT covers_all_districts INTO v_covers FROM public.institutions WHERE id = NEW.institution_id;
  NEW.collaborator_other := NULLIF(TRIM(NEW.form_data->>'collaborator_other'), '');

  -- Districts lead every district report.
  IF COALESCE(v_covers, FALSE) THEN
    NEW.lead_institution_id := NEW.institution_id;
    NEW.collaborator_other  := NULL;
    RETURN NEW;
  END IF;

  IF v_code IS NULL THEN
    v_lead := NEW.institution_id;            -- the institution reports as lead
  ELSE
    SELECT id INTO v_lead FROM public.institutions WHERE code = v_code;
    IF v_lead IS NULL THEN
      RAISE EXCEPTION 'Unknown lead institution "%"', v_code USING ERRCODE = '23503';
    END IF;
  END IF;

  IF NEW.collaborator_other IS NOT NULL AND v_lead IS DISTINCT FROM NEW.institution_id THEN
    RAISE EXCEPTION 'A report for an organisation not in the list is entered by the lead institution''s staff: choose your own institution as lead'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.nbsap_target_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.nbsap_target_leads l
                     WHERE l.target_id = NEW.nbsap_target_id AND l.institution_id = v_lead) THEN
    SELECT string_agg(i.code, ', ' ORDER BY i.code) INTO v_leads
    FROM public.nbsap_target_leads l JOIN public.institutions i ON i.id = l.institution_id
    WHERE l.target_id = NEW.nbsap_target_id;
    RAISE EXCEPTION 'Choose the lead institution of Target %: %', NEW.nbsap_target_id,
      COALESCE(v_leads, 'none recorded (ask REMA)') USING ERRCODE = '23514';
  END IF;

  NEW.lead_institution_id := v_lead;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_report_lead() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS aa_resolve_report_scope_lead ON public.toolkit_reports;
CREATE TRIGGER aa_resolve_report_scope_lead
  BEFORE INSERT ON public.toolkit_reports
  FOR EACH ROW EXECUTE FUNCTION public.resolve_report_lead();

-- Existing reports: the reporting institution is the lead.
UPDATE public.toolkit_reports SET lead_institution_id = institution_id WHERE lead_institution_id IS NULL;

-- ============================================================
-- 3. VALIDATION BY THE LEAD INSTITUTION
-- ============================================================

-- The institution stage (scope 'report_institution') acts on the lead.
CREATE OR REPLACE FUNCTION public.can_act_at_stage(
  p_stage INTEGER, p_institution INTEGER, p_district INTEGER, p_lead INTEGER)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.validation_stages st
    JOIN public.user_scopes sc ON sc.scope_role = st.scope_role AND sc.user_id = auth.uid()
    LEFT JOIN public.institutions ni ON ni.code = st.institution_code
    WHERE st.id = p_stage
      AND CASE st.scope_match
            WHEN 'report_district'    THEN sc.district_id IS NOT NULL AND sc.district_id = p_district
            WHEN 'report_institution' THEN sc.institution_id = COALESCE(p_lead, p_institution)
                                           AND (sc.district_id IS NULL OR sc.district_id IS NOT DISTINCT FROM p_district)
            WHEN 'national'           THEN sc.institution_id = ni.id
          END
  );
$$;

CREATE OR REPLACE FUNCTION public.can_read_as_validator(
  p_route INTEGER[], p_institution INTEGER, p_district INTEGER, p_lead INTEGER)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM unnest(COALESCE(p_route, '{}')) AS r(stage_id)
    WHERE public.can_act_at_stage(r.stage_id, p_institution, p_district, p_lead)
  );
$$;

-- The 3-argument forms (M02) keep working: no lead = the institution.
CREATE OR REPLACE FUNCTION public.can_act_at_stage(p_stage INTEGER, p_institution INTEGER, p_district INTEGER)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT public.can_act_at_stage(p_stage, p_institution, p_district, NULL); $$;

CREATE OR REPLACE FUNCTION public.can_read_as_validator(p_route INTEGER[], p_institution INTEGER, p_district INTEGER)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT public.can_read_as_validator(p_route, p_institution, p_district, NULL); $$;

REVOKE ALL ON FUNCTION public.can_act_at_stage(INTEGER, INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_read_as_validator(INTEGER[], INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_act_at_stage(INTEGER, INTEGER, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_read_as_validator(INTEGER[], INTEGER, INTEGER, INTEGER) TO authenticated;

DROP POLICY IF EXISTS "Validators read routed reports" ON public.toolkit_reports;
CREATE POLICY "Validators read routed reports" ON public.toolkit_reports
  FOR SELECT USING (public.can_read_as_validator(route, institution_id, district_id, lead_institution_id));

-- review_report (M02) with the lead institution at the institution stage.
CREATE OR REPLACE FUNCTION public.review_report(p_report UUID, p_action TEXT, p_note TEXT DEFAULT NULL)
RETURNS public.toolkit_reports
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   UUID := auth.uid();
  r       public.toolkit_reports%ROWTYPE;
  v_stage INTEGER;
  v_pos   INTEGER;
  v_next  INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;
  IF p_action NOT IN ('approve', 'return', 'reject') THEN
    RAISE EXCEPTION 'Action must be approve, return or reject' USING ERRCODE = '22023';
  END IF;
  IF p_action IN ('return', 'reject') AND NULLIF(TRIM(p_note), '') IS NULL THEN
    RAISE EXCEPTION 'Explain why: a note is required to % a report', p_action USING ERRCODE = '22023';
  END IF;

  SELECT * INTO r FROM public.toolkit_reports WHERE id = p_report FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found' USING ERRCODE = '22023';
  END IF;
  IF r.submitted_by = v_uid THEN
    RAISE EXCEPTION 'You cannot review your own submission' USING ERRCODE = '42501';
  END IF;

  IF r.workflow_status = 'published' THEN
    -- Withdrawing a publication (DHIS2 "unapprove"): final stage only, by return.
    v_stage := r.route[array_length(r.route, 1)];
    IF p_action <> 'return' THEN
      RAISE EXCEPTION 'A published report can only be returned' USING ERRCODE = '22023';
    END IF;
  ELSIF r.workflow_status IN ('submitted', 'in_validation') THEN
    v_stage := r.current_stage_id;
  ELSE
    RAISE EXCEPTION 'This report is % and is not waiting for validation', r.workflow_status USING ERRCODE = '22023';
  END IF;

  IF NOT public.can_act_at_stage(v_stage, r.institution_id, r.district_id, r.lead_institution_id) THEN
    RAISE EXCEPTION 'You are not a validator for this stage of this report' USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('nbsap.workflow_rpc', 'on', TRUE);

  IF p_action = 'approve' THEN
    v_pos  := array_position(r.route, v_stage);
    v_next := r.route[v_pos + 1];
    IF v_next IS NULL THEN
      UPDATE public.toolkit_reports
      SET workflow_status = 'published', current_stage_id = NULL, last_action = 'publish',
          review_note = NULLIF(TRIM(p_note), ''), reviewed_by = v_uid, reviewed_at = NOW(), published_at = NOW()
      WHERE id = p_report RETURNING * INTO r;
    ELSE
      UPDATE public.toolkit_reports
      SET workflow_status = 'in_validation', current_stage_id = v_next, last_action = 'approve',
          review_note = NULLIF(TRIM(p_note), '')
      WHERE id = p_report RETURNING * INTO r;
    END IF;
  ELSIF p_action = 'return' THEN
    UPDATE public.toolkit_reports
    SET workflow_status = 'returned', returned_at_stage_id = v_stage, current_stage_id = v_stage,
        last_action = 'return', review_note = TRIM(p_note), published_at = NULL
    WHERE id = p_report RETURNING * INTO r;
  ELSE
    UPDATE public.toolkit_reports
    SET workflow_status = 'rejected', current_stage_id = v_stage, last_action = 'reject',
        review_note = TRIM(p_note), reviewed_by = v_uid, reviewed_at = NOW()
    WHERE id = p_report RETURNING * INTO r;
  END IF;

  PERFORM set_config('nbsap.workflow_rpc', 'off', TRUE);
  RETURN r;
END;
$$;

UPDATE public.validation_stages
SET name = 'Lead institution validation'
WHERE code = 'ministry' AND name = 'Ministry / institution validation';

INSERT INTO public.audit_log (user_id, action_type, action, detail, role, source)
VALUES (NULL, 'schema_migration', 'Lead and collaborating institutions (049)',
        'Reports name a collaborating organisation and one NBSAP lead institution; the lead validates before REMA; districts lead district reports.',
        'system', 'database');

COMMIT;
