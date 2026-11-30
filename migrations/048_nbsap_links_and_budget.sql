-- ============================================================
-- Migration: 048_nbsap_links_and_budget.sql
-- Links the reporting chain to the NBSAP 2025-2030 (Ministry of
-- Environment / REMA):
--   reporting module -> reporting stakeholder -> lead institution
--   -> national target and its indicators -> budget.
--
-- Source document: "National Biodiversity Strategy and Action Plan
-- NBSAP (2025-2030)", Republic of Rwanda, Ministry of Environment.
--   * Sections 8.1-8.6 (Tables 5-9 and the industrial sector table):
--     sectoral activities with lead organisation, collaborators,
--     timeline and reference national targets.
--   * Section 9.2 (Table 10, resource mobilisation) and 9.3 (Table 11,
--     capacity development): no target column in the document; linked
--     to Target 19 and Target 20, the targets those sections serve
--     (target_source = 'section').
--   * Table 12: cost of each national target (USD and RWF as printed;
--     total USD 355,050,000).
--
--   1. nbsap_sector_activities (+ parties, + targets), seeded verbatim.
--   2. nbsap_targets.budget_usd / budget_rwf / budget_source.
--   3. v_target_nbsap_links: per target, the lead institutions and
--      collaborators (from the sectoral plans), the cost, indicators in
--      use and the budget utilised in published T01 reports.
--      v_institution_nbsap_roles: per institution and target, its role.
--      v_reporting_chain: module -> stakeholder -> target -> role,
--      leads, indicators, cost.
--   4. Revision of the reporting stakeholders: every institution named
--      in the sectoral plans gets the targets it leads or collaborates on
--      (added to institutions.target_ids, nothing removed) and the
--      reporting module of its kind (T01 public institutions, T02 District
--      Authorities, T03 private sector, T04 academia and research), so it
--      can report on them.
-- Names in the document that are not one institution (e.g. "Higher
-- learning institutions", "Financial Institutions") stay as text. "RICA"
-- is defined in the NBSAP as the Rwanda Institute for Conservation
-- Agriculture, a different body from RICA in the institutions table
-- (the Inspectorate), so it is kept as text and not linked.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.target_reference_sheets') IS NULL THEN
    RAISE EXCEPTION 'Migration 048 needs 045 (indicator reference data). Apply 037-047 first.';
  END IF;
END $$;

-- ============================================================
-- 1. SECTORAL ACTIVITIES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.nbsap_sector_activities (
  id            SERIAL PRIMARY KEY,
  sector        TEXT NOT NULL CHECK (sector IN ('agriculture_fisheries', 'forestry', 'water', 'tourism',
                                                'urbanisation', 'industrial', 'finance_mobilisation',
                                                'capacity_development')),
  source_table  TEXT NOT NULL,
  item_no       INTEGER NOT NULL,
  activity      TEXT NOT NULL,
  start_year    INTEGER,
  end_year      INTEGER,
  -- 'stated' = target column of the table; 'section' = the target the
  -- section serves (Tables 10 and 11 have no target column); 'none'.
  target_source TEXT NOT NULL CHECK (target_source IN ('stated', 'section', 'none')),
  source        TEXT NOT NULL DEFAULT 'NBSAP 2025-2030, Ministry of Environment / REMA',
  UNIQUE (source_table, item_no)
);

CREATE TABLE IF NOT EXISTS public.nbsap_sector_activity_parties (
  activity_id    INTEGER NOT NULL REFERENCES public.nbsap_sector_activities(id) ON DELETE CASCADE,
  role           TEXT NOT NULL CHECK (role IN ('lead', 'collaborator')),
  ordinal        INTEGER NOT NULL,
  label          TEXT NOT NULL,           -- exactly as printed in the NBSAP
  institution_id INTEGER REFERENCES public.institutions(id) ON DELETE SET NULL,
  PRIMARY KEY (activity_id, role, ordinal)
);

CREATE TABLE IF NOT EXISTS public.nbsap_sector_activity_targets (
  activity_id INTEGER NOT NULL REFERENCES public.nbsap_sector_activities(id) ON DELETE CASCADE,
  target_id   INTEGER NOT NULL REFERENCES public.nbsap_targets(id) ON DELETE CASCADE,
  PRIMARY KEY (activity_id, target_id)
);

COMMENT ON TABLE public.nbsap_sector_activities IS
'Sectoral action plans of the NBSAP 2025-2030 (sections 8-9, Tables 5-11 and the industrial sector table), verbatim apart from light shortening.';

-- Document names -> institution codes where the name is not the code.
CREATE TEMP TABLE _nbsap_label_codes (label TEXT PRIMARY KEY, code TEXT) ON COMMIT DROP;
INSERT INTO _nbsap_label_codes VALUES
  ('Ministry of Environment', 'MoE'),
  ('Ministry of Education', 'MINEDUC'),
  ('MINIEDUC', 'MINEDUC'),
  ('City of Kigali', 'Kigali City'),
  ('RICA', NULL);  -- different body: see header

CREATE TEMP TABLE _nbsap_rows (
  sector TEXT, source_table TEXT, item_no INTEGER, activity TEXT, start_year INTEGER, end_year INTEGER,
  target_source TEXT, leads TEXT[], collaborators TEXT[], targets INTEGER[]
) ON COMMIT DROP;

INSERT INTO _nbsap_rows VALUES
  ('agriculture_fisheries', 'Table 5', 1, 'Promote agroecological practices such as crop rotation, agroforestry and organic farming, and expand the area under agroecology, conservation/regenerative agriculture and carbon farming.', 2025, 2030, 'stated', ARRAY['MINAGRI']::TEXT[], ARRAY['RDB', 'RAB']::TEXT[], ARRAY[5, 7, 10]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 2, 'Develop and implement sustainable land management practices to prevent soil erosion and maintain soil fertility (effective erosion control with nature-based solutions in high-risk areas).', 2024, 2028, 'stated', ARRAY['MINAGRI']::TEXT[], ARRAY['REMA', 'RAB', 'RMB']::TEXT[], ARRAY[7, 11]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 3, 'Promote the use of organic fertilisers to enhance soil health, reduce chemical runoff and promote biodiversity conservation in agricultural lands.', 2024, 2030, 'stated', ARRAY['MINAGRI']::TEXT[], ARRAY['RDB', 'REMA']::TEXT[], ARRAY[5]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 4, 'Conduct research on nitrogen use efficiency on major crops and disseminate the findings for practical application in agricultural fields.', 2025, 2030, 'stated', ARRAY['RAB', 'Agricultural Research Organisations']::TEXT[], ARRAY['Higher learning Institutions', 'MINAGRI']::TEXT[], ARRAY[7]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 5, 'Mainstream biodiversity into agriculture policy, strategy and plans.', 2025, 2030, 'stated', ARRAY['MINAGRI']::TEXT[], ARRAY['REMA', 'RAB']::TEXT[], ARRAY[1, 14]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 6, 'Implement mitigation measures to decrease fertilisers and pesticides entering wetlands (regulations and guidelines on fertiliser and pesticide use in wetlands) to improve water quality and ecosystem health.', 2025, 2030, 'stated', ARRAY['MINAGRI']::TEXT[], ARRAY['Ministry of Environment', 'REMA', 'RAB', 'RICA']::TEXT[], ARRAY[7]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 7, 'Provide farmers with training on the safe use, handling and disposal of pesticides to protect biodiversity and ecosystems.', 2025, 2030, 'stated', ARRAY['RICA']::TEXT[], ARRAY['MINAGRI', 'RAB', 'RICA', 'RCA']::TEXT[], ARRAY[7]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 8, 'Implement a circular economy model for integrated fish and plant production (aquaponics) that reduces chemical fertilisers, improves resource efficiency and supports aquatic and terrestrial biodiversity.', 2025, 2027, 'stated', ARRAY['MINAGRI', 'RAB']::TEXT[], ARRAY['REMA', 'RAB']::TEXT[], ARRAY[10]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 9, 'Promote apiculture in appropriate bee reserves (Nyungwe, Gishwati, Mukura, Virunga and Akagera National Parks, Ruhande Arboretum) away from agricultural activities.', 2025, 2028, 'stated', ARRAY['MINAGRI']::TEXT[], ARRAY['RDB', 'RAB']::TEXT[], ARRAY[10]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 10, 'Promote sustainable production and consumption in the agriculture sector.', 2025, 2030, 'stated', ARRAY['MINAGRI']::TEXT[], ARRAY['RAB', 'REMA', 'CPCIC']::TEXT[], ARRAY[16]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 11, 'Develop and implement biosafety measures for the safe handling, use and transfer of GMOs and biotechnology products in the agriculture sector.', 2025, 2027, 'stated', ARRAY['REMA']::TEXT[], ARRAY['Ministry of Environment', 'RAB', 'FDA', 'RICA']::TEXT[], ARRAY[17]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 12, 'Conserve local animal and plant genetic resources to preserve biodiversity and maintain ecosystem resilience.', 2025, 2030, 'stated', ARRAY['MINAGRI']::TEXT[], ARRAY['RAB', 'REMA']::TEXT[], ARRAY[4]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 13, 'Promote alternative livelihoods such as agroforestry and other sustainable income-generating activities to reduce pressure on wild species.', 2025, 2030, 'stated', ARRAY['MINAGRI']::TEXT[], ARRAY['REMA']::TEXT[], ARRAY[9]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 14, 'Enhance investment in livestock sheds and water infrastructure to implement the zero-grazing policy.', 2025, 2030, 'stated', ARRAY['MINAGRI']::TEXT[], ARRAY['RAB', 'RWB']::TEXT[], ARRAY[5]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 15, 'Strengthen strategies and regulations that promote sustainability in agriculture.', 2025, 2030, 'stated', ARRAY['MINAGRI']::TEXT[], ARRAY['REMA']::TEXT[], ARRAY[10]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 16, 'Conduct a study on fish maximum sustainable yield.', 2025, 2026, 'stated', ARRAY['RAB']::TEXT[], ARRAY['MINAGRI', 'RWB', 'REMA']::TEXT[], ARRAY[9]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 17, 'Adopt best restoration practices that prioritise the preservation and recovery of native threatened fish species.', 2025, 2030, 'stated', ARRAY['RAB']::TEXT[], ARRAY['RWB', 'REMA']::TEXT[], ARRAY[5]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 18, 'Develop and implement guidelines for sustainable management of biodiversity in aquaculture.', 2025, 2030, 'none', ARRAY['RAB']::TEXT[], ARRAY['RWB', 'REMA']::TEXT[], ARRAY[]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 19, 'Enhance the knowledge and skills of fishers, fish farmers and other value chain actors in sustainable fishing practices.', 2025, 2030, 'stated', ARRAY['RAB']::TEXT[], ARRAY['MINAGRI']::TEXT[], ARRAY[5]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 20, 'Promote technology for aquaculture to maintain native species.', 2025, 2030, 'stated', ARRAY['RAB']::TEXT[], ARRAY['MINAGRI', 'RWB']::TEXT[], ARRAY[5]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 21, 'Identify/develop strategies and guidelines for sustainable consumption and production in the fishery.', 2025, 2030, 'stated', ARRAY['RAB']::TEXT[], ARRAY['RWB', 'REMA']::TEXT[], ARRAY[16]::INTEGER[]),
  ('agriculture_fisheries', 'Table 5', 22, 'Strengthen strategies and regulations that promote sustainability in aquaculture and fisheries.', 2025, 2030, 'stated', ARRAY['RAB']::TEXT[], ARRAY['RWB', 'REMA']::TEXT[], ARRAY[10]::INTEGER[]),
  ('forestry', 'Table 6', 1, 'Maintain and expand the forest cover to more than 30.4% of Rwandan territory.', 2025, 2030, 'stated', ARRAY['RFA']::TEXT[], ARRAY['Ministry of Environment', 'REMA', 'MINAGRI']::TEXT[], ARRAY[1, 2, 3, 5, 8]::INTEGER[]),
  ('forestry', 'Table 6', 2, 'Develop and implement a long-term (5-year) forest restoration plan for highly degraded forest landscapes.', 2024, 2030, 'stated', ARRAY['RFA']::TEXT[], ARRAY['RDB', 'REMA']::TEXT[], ARRAY[1, 2, 3]::INTEGER[]),
  ('forestry', 'Table 6', 3, 'Increase landscape restoration by at least 300,000 ha using nature-based solutions (agroforestry, terraces with agroforestry, silvo-pastoralism, riverbank protection, gully reclamation).', 2025, 2028, 'stated', ARRAY['RFA', 'MINAGRI']::TEXT[], ARRAY['Ministry of Environment', 'REMA', 'RDB']::TEXT[], ARRAY[8]::INTEGER[]),
  ('forestry', 'Table 6', 4, 'Manage and maintain forest resources to ensure biodiversity conservation and sustainable provision of ecosystem goods and services.', 2025, 2030, 'stated', ARRAY['RFA', 'RDB']::TEXT[], ARRAY['REMA']::TEXT[], ARRAY[3, 10]::INTEGER[]),
  ('forestry', 'Table 6', 5, 'Increase research on forest diseases, pests and parasites and set strategies to prevent and control them.', 2025, 2030, 'stated', ARRAY['RFA']::TEXT[], ARRAY['Forestry Research Institutions and Universities']::TEXT[], ARRAY[11]::INTEGER[]),
  ('forestry', 'Table 6', 6, 'Strengthen strategies and regulations that promote sustainability in forestry.', 2025, 2030, 'stated', ARRAY['RFA']::TEXT[], ARRAY['REMA', 'MoE']::TEXT[], ARRAY[10]::INTEGER[]),
  ('forestry', 'Table 6', 7, 'Provide technical support to local community-based forest management for improved conservation and sustainable use of forest resources.', 2025, 2030, 'stated', ARRAY['RFA']::TEXT[], ARRAY['REMA', 'RDB']::TEXT[], ARRAY[1, 3, 4, 5, 8, 9, 10]::INTEGER[]),
  ('water', 'Table 7', 1, 'Strengthen wetland management through the establishment of a sustainable eco-park.', 2025, 2030, 'stated', ARRAY['REMA']::TEXT[], ARRAY['REMA', 'RDB', 'RWB', 'MINALOC']::TEXT[], ARRAY[2]::INTEGER[]),
  ('water', 'Table 7', 2, 'Promote sustainable use of water bodies for economic activities while protecting aquatic biodiversity and minimising ecosystem disruption.', 2025, 2030, 'stated', ARRAY['RWB']::TEXT[], ARRAY['REMA']::TEXT[], ARRAY[3, 5]::INTEGER[]),
  ('water', 'Table 7', 3, 'Develop and implement guidelines for the sustainable management of biodiversity in aquaculture.', 2025, 2026, 'stated', ARRAY['RWB']::TEXT[], ARRAY['REMA']::TEXT[], ARRAY[5]::INTEGER[]),
  ('water', 'Table 7', 4, 'Strengthen lake water parameter monitoring and ecology.', 2025, 2030, 'stated', ARRAY['RWB']::TEXT[], ARRAY['MINAGRI', 'REMA']::TEXT[], ARRAY[6]::INTEGER[]),
  ('water', 'Table 7', 5, 'Support the establishment of aquaparks.', 2025, 2030, 'stated', ARRAY['MINAGRI']::TEXT[], ARRAY['RDB']::TEXT[], ARRAY[5]::INTEGER[]),
  ('water', 'Table 7', 6, 'Strengthen rainwater harvesting for erosion control and irrigation.', 2025, 2030, 'stated', ARRAY['RWB']::TEXT[], ARRAY['MINAGRI']::TEXT[], ARRAY[8]::INTEGER[]),
  ('water', 'Table 7', 7, 'Expand river buffer zones to small rivers and expand sediment retention through grey and green infrastructure.', 2025, 2030, 'stated', ARRAY['RWB']::TEXT[], ARRAY['MINAGRI']::TEXT[], ARRAY[11]::INTEGER[]),
  ('water', 'Table 7', 8, 'Maintain and enhance water-related ecosystem services.', 2025, 2030, 'stated', ARRAY['RWB']::TEXT[], ARRAY['REMA']::TEXT[], ARRAY[11]::INTEGER[]),
  ('water', 'Table 7', 9, 'Empower local communities to sustainably manage inland water ecosystems through community-based natural resource management.', 2025, 2026, 'stated', ARRAY['RWB']::TEXT[], ARRAY['REMA', 'RDB']::TEXT[], ARRAY[4]::INTEGER[]),
  ('tourism', 'Table 8', 1, 'Promote sustainable tourism that supports ecosystem services and local communities.', 2025, 2030, 'stated', ARRAY['RDB']::TEXT[], ARRAY['REMA']::TEXT[], ARRAY[11]::INTEGER[]),
  ('tourism', 'Table 8', 2, 'Identify/develop strategies and guidelines for sustainable consumption and production in the tourism sector.', 2025, 2030, 'stated', ARRAY['RDB']::TEXT[], ARRAY['REMA']::TEXT[], ARRAY[16]::INTEGER[]),
  ('tourism', 'Table 8', 3, 'Identify and implement agro-eco-tourism opportunities that promote biodiversity conservation and sustainable land use.', 2025, 2030, 'stated', ARRAY['RDB']::TEXT[], ARRAY['REMA', 'MINAGRI', 'RAB']::TEXT[], ARRAY[5]::INTEGER[]),
  ('tourism', 'Table 8', 4, 'Promote alternative livelihoods such as eco-tourism to reduce pressure on wild species.', 2025, 2030, 'stated', ARRAY['RDB']::TEXT[], ARRAY['REMA', 'MINAGRI', 'RAB']::TEXT[], ARRAY[9]::INTEGER[]),
  ('urbanisation', 'Table 9', 1, 'Develop and implement nature-based solutions (NbS) plans for cities and towns in line with the existing master plan.', 2025, 2030, 'stated', ARRAY['MININFRA']::TEXT[], ARRAY['City of Kigali', 'REMA', 'MINEMA']::TEXT[], ARRAY[12]::INTEGER[]),
  ('urbanisation', 'Table 9', 2, 'Enhance the establishment of green urban spaces and wetlands in satellite and secondary cities.', 2025, 2030, 'stated', ARRAY['MoE']::TEXT[], ARRAY['City of Kigali', 'REMA']::TEXT[], ARRAY[12]::INTEGER[]),
  ('urbanisation', 'Table 9', 3, 'Promote the establishment of new parks and community gardens in urban areas.', 2025, 2030, 'stated', ARRAY['MININFRA']::TEXT[], ARRAY['City of Kigali', 'REMA']::TEXT[], ARRAY[12]::INTEGER[]),
  ('urbanisation', 'Table 9', 4, 'Enhance the quality and accessibility of existing green spaces.', 2025, 2030, 'stated', ARRAY['MININFRA']::TEXT[], ARRAY['City of Kigali']::TEXT[], ARRAY[12, 2, 14]::INTEGER[]),
  ('urbanisation', 'Table 9', 5, 'Promote biodiversity conservation within urban green spaces (e.g. native plant species adapted to urban areas).', 2025, 2030, 'stated', ARRAY['MININFRA']::TEXT[], ARRAY['City of Kigali', 'REMA']::TEXT[], ARRAY[12, 2, 8, 14]::INTEGER[]),
  ('urbanisation', 'Table 9', 6, 'Enforce river buffer zone protection and expand sediment retention through grey and green infrastructure.', 2025, 2030, 'stated', ARRAY['MoE']::TEXT[], ARRAY['City of Kigali', 'RWB', 'REMA']::TEXT[], ARRAY[11]::INTEGER[]),
  ('industrial', 'Section 8.6', 1, 'Enhance control of environmental enforcement and compliance in the industrial sector.', 2026, 2030, 'stated', ARRAY['REMA']::TEXT[], ARRAY['Local authorities', 'RDB', 'PSF']::TEXT[], ARRAY[7, 14, 15]::INTEGER[]),
  ('industrial', 'Section 8.6', 2, 'Develop an emission factor for industries.', 2026, 2030, 'stated', ARRAY['REMA']::TEXT[], ARRAY['MoE']::TEXT[], ARRAY[7, 14, 15, 21]::INTEGER[]),
  ('industrial', 'Section 8.6', 3, 'Promote improved waste disposal, including hazardous waste.', 2026, 2030, 'stated', ARRAY['REMA']::TEXT[], ARRAY['PSF', 'City and urban area authorities']::TEXT[], ARRAY[7, 8, 14, 22]::INTEGER[]),
  ('industrial', 'Section 8.6', 4, 'Promote recycling and reuse in industry.', 2026, 2030, 'stated', ARRAY['REMA']::TEXT[], ARRAY['PSF', 'City and urban area authorities']::TEXT[], ARRAY[7, 14, 15, 16]::INTEGER[]),
  ('industrial', 'Section 8.6', 5, 'Monitor air pollution in industries and set up automated self-monitoring systems.', 2026, 2030, 'stated', ARRAY['REMA']::TEXT[], ARRAY['PSF']::TEXT[], ARRAY[7, 14, 15, 21]::INTEGER[]),
  ('industrial', 'Section 8.6', 6, 'Conduct an inventory of sources of industrial pollution in Rwanda.', 2026, 2027, 'stated', ARRAY['REMA']::TEXT[], ARRAY['PSF']::TEXT[], ARRAY[7, 14, 15, 21]::INTEGER[]),
  ('finance_mobilisation', 'Table 10', 1, 'Create a specialised advocacy and awareness-raising unit within the Rwanda Green Fund (FONERWA) to mobilise sustainable financing for biodiversity from government budgets, donors, private investment and philanthropy.', 2025, 2025, 'section', ARRAY['RDB']::TEXT[], ARRAY['MINECOFIN', 'MoE', 'REMA', 'RDB', 'CoEB']::TEXT[], ARRAY[19]::INTEGER[]),
  ('finance_mobilisation', 'Table 10', 2, 'Investigate and implement innovative financing mechanisms such as biodiversity offsets, payment for ecosystem services and green bonds.', 2025, 2026, 'section', ARRAY['RDB', 'MoE', 'REMA']::TEXT[], ARRAY['Financial Institutions', 'REMA']::TEXT[], ARRAY[19]::INTEGER[]),
  ('finance_mobilisation', 'Table 10', 3, 'Strengthen and attract partnerships with international donors and development partners for long-term financial support of NBSAP activities.', 2025, 2030, 'section', ARRAY['Ministry of Environment']::TEXT[], ARRAY['International donor agencies', 'conservation NGOs']::TEXT[], ARRAY[19]::INTEGER[]),
  ('finance_mobilisation', 'Table 10', 4, 'Avoid duplicated allocation of resources; allocate resources for training programmes for communities, government officials and conservation practitioners.', 2025, 2026, 'section', ARRAY['RDB']::TEXT[], ARRAY['CoEB', 'Training institutions', 'NGOs', 'international organisations']::TEXT[], ARRAY[19]::INTEGER[]),
  ('finance_mobilisation', 'Table 10', 5, 'Increase funding for biodiversity research and dissemination; strengthen the national biodiversity database (RBIS) and create a national gene bank.', 2025, 2030, 'section', ARRAY['RDB', 'MoE', 'REMA']::TEXT[], ARRAY['Higher Learning institutions', 'CoEB', 'other Research institutions', 'NGOs']::TEXT[], ARRAY[19]::INTEGER[]),
  ('finance_mobilisation', 'Table 10', 6, 'Ensure the monitoring and evaluation (M&E) framework is well funded and integrated into all biodiversity and conservation projects.', 2025, 2030, 'section', ARRAY['Ministry of Environment']::TEXT[], ARRAY['RDB', 'research institutions']::TEXT[], ARRAY[19]::INTEGER[]),
  ('finance_mobilisation', 'Table 10', 7, 'Raise awareness in the financial and real sectors on nature-related risks.', 2025, 2030, 'section', ARRAY['Ministry of Environment']::TEXT[], ARRAY['RDB', 'research institutions']::TEXT[], ARRAY[19]::INTEGER[]),
  ('finance_mobilisation', 'Table 10', 8, 'Enforce the compliance process of ESG reporting on nature-related financial disclosures.', 2025, 2030, 'section', ARRAY['Ministry of Environment']::TEXT[], ARRAY['RDB', 'research institutions']::TEXT[], ARRAY[19]::INTEGER[]),
  ('finance_mobilisation', 'Table 10', 9, 'Incorporate nature-risk issues in the financial sector''s own instances for their dissemination.', 2025, 2030, 'section', ARRAY['Ministry of Environment']::TEXT[], ARRAY['RDB', 'research institutions']::TEXT[], ARRAY[19]::INTEGER[]),
  ('capacity_development', 'Table 11', 1, 'Develop specialised training programmes and scholarships in biodiversity conservation, ecology, environmental management and conservation science.', 2025, 2030, 'section', ARRAY['REMA']::TEXT[], ARRAY['MINIEDUC', 'higher learning institutions', 'CoEB', 'international organisations', 'private sector']::TEXT[], ARRAY[20]::INTEGER[]),
  ('capacity_development', 'Table 11', 2, 'Establish/strengthen centres for professional development in biodiversity conservation (courses, workshops, certifications).', 2025, 2026, 'section', ARRAY['Ministry of Education']::TEXT[], ARRAY['Ministry of Environment', 'RDB', 'training institutions', 'NGOs']::TEXT[], ARRAY[20]::INTEGER[]),
  ('capacity_development', 'Table 11', 3, 'Train personnel in advanced ecosystem restoration techniques, including habitat rehabilitation and reforestation.', 2025, 2025, 'section', ARRAY['RDB']::TEXT[], ARRAY['International organisations', 'research institutions']::TEXT[], ARRAY[20]::INTEGER[]),
  ('capacity_development', 'Table 11', 4, 'Create training programmes on species reintroduction and wildlife management.', 2025, 2025, 'section', ARRAY['RDB']::TEXT[], ARRAY['Conservation NGOs', 'wildlife research institutions']::TEXT[], ARRAY[20]::INTEGER[]),
  ('capacity_development', 'Table 11', 5, 'Organise training for policymakers, legal experts and conservation practitioners on biodiversity policy, environmental law and governance.', 2025, 2025, 'section', ARRAY['Ministry of Environment']::TEXT[], ARRAY['Ministry of Justice', 'legal experts', 'NGOs']::TEXT[], ARRAY[20]::INTEGER[]),
  ('capacity_development', 'Table 11', 6, 'Organise an annual Biodiversity Forum to present achievements, research and experience and engage the private sector in biodiversity investment.', 2026, 2026, 'section', ARRAY['REMA']::TEXT[], ARRAY['MoE', 'CoEB', 'National and international NGOs']::TEXT[], ARRAY[20]::INTEGER[]);

INSERT INTO public.nbsap_sector_activities
  (sector, source_table, item_no, activity, start_year, end_year, target_source)
SELECT sector, source_table, item_no, activity, start_year, end_year, target_source FROM _nbsap_rows
ON CONFLICT (source_table, item_no) DO NOTHING;

INSERT INTO public.nbsap_sector_activity_parties (activity_id, role, ordinal, label, institution_id)
SELECT a.id, p.role, p.ordinal, p.label,
       (SELECT i.id FROM public.institutions i
        WHERE i.code = CASE WHEN m.label IS NOT NULL THEN m.code ELSE p.label END)
FROM _nbsap_rows r
JOIN public.nbsap_sector_activities a ON a.source_table = r.source_table AND a.item_no = r.item_no
CROSS JOIN LATERAL (
  SELECT 'lead' AS role, o::INTEGER AS ordinal, l AS label FROM unnest(r.leads) WITH ORDINALITY u(l, o)
  UNION ALL
  SELECT 'collaborator', o::INTEGER, l FROM unnest(r.collaborators) WITH ORDINALITY u(l, o)
) p
LEFT JOIN _nbsap_label_codes m ON m.label = p.label
ON CONFLICT (activity_id, role, ordinal) DO NOTHING;

INSERT INTO public.nbsap_sector_activity_targets (activity_id, target_id)
SELECT a.id, t
FROM _nbsap_rows r
JOIN public.nbsap_sector_activities a ON a.source_table = r.source_table AND a.item_no = r.item_no
CROSS JOIN LATERAL unnest(r.targets) t
WHERE EXISTS (SELECT 1 FROM public.nbsap_targets x WHERE x.id = t)
ON CONFLICT DO NOTHING;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.nbsap_sector_activities) < 69 THEN
    RAISE EXCEPTION 'Expected @@COUNT@@ NBSAP sectoral activities';
  END IF;
END $$;

-- ============================================================
-- 2. TARGET BUDGETS (NBSAP Table 12)
-- ============================================================

ALTER TABLE public.nbsap_targets
  ADD COLUMN IF NOT EXISTS budget_usd    NUMERIC,
  ADD COLUMN IF NOT EXISTS budget_rwf    NUMERIC,
  ADD COLUMN IF NOT EXISTS budget_source TEXT;

COMMENT ON COLUMN public.nbsap_targets.budget_usd IS 'Cost of the target, NBSAP 2025-2030 Table 12 (USD).';
COMMENT ON COLUMN public.nbsap_targets.budget_rwf IS 'Cost of the target, NBSAP 2025-2030 Table 12 (RWF, as printed).';

UPDATE public.nbsap_targets t
SET budget_usd = v.usd, budget_rwf = v.rwf,
    budget_source = 'NBSAP 2025-2030, Table 12 (NBSAP Summary Costing for National Targets)'
FROM (VALUES
  (1, 14000000, 15767360000),
  (2, 167000000, 188082080000),
  (3, 5200000, 5856448000),
  (4, 26000000, 29282240000),
  (5, 1750000, 1970920000),
  (6, 1050000, 1182552000),
  (7, 1300000, 1464112000),
  (8, 59500000, 67011280000),
  (9, 8300000, 9347792000),
  (10, 6500000, 7320560000),
  (11, 11900000, 13402256000),
  (12, 33000000, 37165920000),
  (13, 900000, 1013616000),
  (14, 700000, 788368000),
  (15, 750000, 844680000),
  (16, 1600000, 1801984000),
  (17, 1000000, 1126240000),
  (18, 600000, 675744000),
  (19, 8500000, 9573040000),
  (20, 2800000, 3153472000),
  (21, 1300000, 1464112000),
  (22, 1400000, 1576736000)
) AS v(id, usd, rwf)
WHERE t.id = v.id AND t.budget_usd IS NULL;

-- ============================================================
-- 3. VIEWS
-- ============================================================

-- Per institution and target: its role in the sectoral plans.
CREATE OR REPLACE VIEW public.v_institution_nbsap_roles
WITH (security_invoker = true) AS
SELECT i.id AS institution_id, i.code, i.name, i.category, t.target_id,
       CASE WHEN bool_or(p.role = 'lead') THEN 'lead' ELSE 'collaborator' END AS role,
       count(DISTINCT p.activity_id) FILTER (WHERE p.role = 'lead')::INTEGER AS lead_activities,
       count(DISTINCT p.activity_id) FILTER (WHERE p.role = 'collaborator')::INTEGER AS collaborator_activities
FROM public.nbsap_sector_activity_parties p
JOIN public.institutions i ON i.id = p.institution_id
JOIN public.nbsap_sector_activity_targets t ON t.activity_id = p.activity_id
GROUP BY i.id, i.code, i.name, i.category, t.target_id;

-- Per target: leads, collaborators, cost, indicators, budget utilised.
CREATE OR REPLACE VIEW public.v_target_nbsap_links
WITH (security_invoker = true) AS
SELECT
  t.id AS target_id, t.title, t.budget_usd, t.budget_rwf, t.budget_source,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name, 'activities', r.lead_activities)
                             ORDER BY r.lead_activities DESC, r.code)
            FROM public.v_institution_nbsap_roles r
            WHERE r.target_id = t.id AND r.role = 'lead'), '[]'::jsonb) AS lead_institutions,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name, 'activities', r.collaborator_activities)
                             ORDER BY r.collaborator_activities DESC, r.code)
            FROM public.v_institution_nbsap_roles r
            WHERE r.target_id = t.id AND r.role = 'collaborator'), '[]'::jsonb) AS collaborating_institutions,
  (SELECT count(*) FROM public.nbsap_sector_activity_targets x WHERE x.target_id = t.id)::INTEGER AS activity_count,
  (SELECT count(*) FROM public.indicators i WHERE i.nbsap_target_id = t.id AND i.in_use)::INTEGER AS indicator_count,
  (SELECT s.lead FROM public.target_reference_sheets s WHERE s.nbsap_target_id = t.id) AS framework_lead,
  -- Budget utilised reported in published T01 reports (visible to the viewer).
  COALESCE((SELECT sum((r.form_data->>'budget_utilized')::NUMERIC)
            FROM public.toolkit_reports r
            WHERE r.nbsap_target_id = t.id AND r.workflow_status = 'published'
              AND (r.form_data->>'budget_utilized') ~ '^[0-9]+(\.[0-9]+)?$'), 0) AS reported_budget_rwf
FROM public.nbsap_targets t;

-- The reporting chain: module -> stakeholder -> target (with role),
-- lead institutions, indicators and cost.
CREATE OR REPLACE VIEW public.v_reporting_chain
WITH (security_invoker = true) AS
SELECT
  m.tool_id, i.id AS institution_id, i.code AS institution_code, i.name AS institution_name,
  i.category, tgt.target_id,
  COALESCE(r.role, 'assigned') AS role,
  COALESCE(r.lead_activities, 0) AS lead_activities,
  COALESCE(r.collaborator_activities, 0) AS collaborator_activities,
  l.title AS target_title, l.lead_institutions, l.indicator_count, l.budget_usd, l.budget_rwf
FROM public.institutions i
CROSS JOIN LATERAL unnest(i.tool_ids) AS m(tool_id)
CROSS JOIN LATERAL unnest(i.target_ids) AS tgt(target_id)
LEFT JOIN public.v_institution_nbsap_roles r ON r.institution_id = i.id AND r.target_id = tgt.target_id
JOIN public.v_target_nbsap_links l ON l.target_id = tgt.target_id
WHERE i.is_active;

GRANT SELECT ON public.v_institution_nbsap_roles, public.v_target_nbsap_links, public.v_reporting_chain TO authenticated;

-- ── Access: signed-in users read; administrators maintain ──
ALTER TABLE public.nbsap_sector_activities       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nbsap_sector_activity_parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nbsap_sector_activity_targets ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['nbsap_sector_activities', 'nbsap_sector_activity_parties', 'nbsap_sector_activity_targets'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Signed-in users read %1$s" ON public.%1$I', t);
    EXECUTE format('CREATE POLICY "Signed-in users read %1$s" ON public.%1$I FOR SELECT USING (auth.uid() IS NOT NULL)', t);
    EXECUTE format('DROP POLICY IF EXISTS "Admins maintain %1$s" ON public.%1$I', t);
    EXECUTE format('CREATE POLICY "Admins maintain %1$s" ON public.%1$I FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin())', t);
    EXECUTE format('DROP TRIGGER IF EXISTS audit_%1$s ON public.%1$I', t);
    EXECUTE format('CREATE TRIGGER audit_%1$s AFTER INSERT OR UPDATE OR DELETE ON public.%1$I FOR EACH ROW EXECUTE FUNCTION public.audit_row_change()', t);
  END LOOP;
END $$;

-- ============================================================
-- 4. REVISE THE REPORTING STAKEHOLDERS
-- ============================================================

-- Targets: add those the institution leads or collaborates on.
UPDATE public.institutions i
SET target_ids = ARRAY(SELECT DISTINCT x FROM unnest(i.target_ids || n.targets) x ORDER BY x)
FROM (SELECT institution_id, array_agg(DISTINCT target_id) AS targets
      FROM public.v_institution_nbsap_roles GROUP BY institution_id) n
WHERE n.institution_id = i.id
  AND NOT (n.targets <@ i.target_ids);

-- Modules: the one for its kind of institution, so it can report.
UPDATE public.institutions i
SET tool_ids = ARRAY(SELECT DISTINCT x FROM unnest(i.tool_ids || ARRAY[m.tool]) x ORDER BY x)
FROM (SELECT DISTINCT r.institution_id,
             CASE
               WHEN r.category = 'Private sector' THEN 'T03'
               WHEN r.category = 'Academia and research' THEN 'T04'
               WHEN r.code = 'District Authorities' THEN 'T02'
               ELSE 'T01'
             END AS tool
      FROM public.v_institution_nbsap_roles r) m
WHERE m.institution_id = i.id
  AND NOT (m.tool = ANY (i.tool_ids));

INSERT INTO public.audit_log (user_id, action_type, action, detail, role, source)
VALUES (NULL, 'schema_migration', 'NBSAP links and budget (048)',
        'Sectoral action plans (NBSAP Tables 5-11), target costs (Table 12), reporting chain views; institutions given the targets and module of their NBSAP roles.',
        'system', 'database');

COMMIT;
