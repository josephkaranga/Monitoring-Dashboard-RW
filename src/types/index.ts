// ============================================================
// NBSAP Monitoring System — TypeScript Types
// ============================================================

// ── USER & AUTH ──────────────────────────────────────────────

export type UserRole =
  | 'policy_monitoring'
  | 'lead_government_ministry_reporting'
  | 'local_reporting'
  | 'dashboard_management'
  | 'programme_alignment'
  | 'public_viewer';

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  policy_monitoring: 'Policy Monitor',
  lead_government_ministry_reporting: 'Lead Government Ministry Reporter',
  local_reporting: 'Local Reporter',
  dashboard_management: 'REMA Administrator',
  programme_alignment: 'Development Partner',
  public_viewer: 'Public Viewer',
};

export const USER_ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  policy_monitoring: 'Read-only access to strategic dashboards and national progress summaries.',
  lead_government_ministry_reporting:
    'Upload and review sector-level indicator data via T01–T04 reporting modules.',
  local_reporting: 'Enter and validate district-level biodiversity monitoring data.',
  dashboard_management:
    'Full system access: verification queue, audit log, user management, all exports.',
  programme_alignment: 'Analytical viewing access for programme alignment and donor reporting.',
  public_viewer:
    'External read-only access to view dashboards, reports, indicators, and maps without modification privileges.',
};

export const USER_ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  policy_monitoring: {
    canSubmitReports: false,
    canApproveReports: false,
    canViewVerifQueue: false,
    canViewAuditLog: false,
    canManageUsers: false,
    canExportRaw: false,
    canViewRiskRegister: true,
    canViewCompliance: true,
    canViewAnalytics: true,
  },
  lead_government_ministry_reporting: {
    canSubmitReports: true,
    canApproveReports: true,
    canViewVerifQueue: true,
    canViewAuditLog: false,
    canManageUsers: false,
    canExportRaw: true,
    canViewRiskRegister: true,
    canViewCompliance: true,
    canViewAnalytics: true,
  },
  local_reporting: {
    canSubmitReports: true,
    canApproveReports: false,
    canViewVerifQueue: false,
    canViewAuditLog: false,
    canManageUsers: false,
    canExportRaw: false,
    canViewRiskRegister: false,
    canViewCompliance: true,
    canViewAnalytics: false,
  },
  dashboard_management: {
    canSubmitReports: true,
    canApproveReports: true,
    canViewVerifQueue: true,
    canViewAuditLog: true,
    canManageUsers: true,
    canExportRaw: true,
    canViewRiskRegister: true,
    canViewCompliance: true,
    canViewAnalytics: true,
  },
  programme_alignment: {
    canSubmitReports: false,
    canApproveReports: false,
    canViewVerifQueue: false,
    canViewAuditLog: false,
    canManageUsers: false,
    canExportRaw: false,
    canViewRiskRegister: true,
    canViewCompliance: true,
    canViewAnalytics: true,
  },
  public_viewer: {
    canSubmitReports: false,
    canApproveReports: false,
    canViewVerifQueue: false,
    canViewAuditLog: false,
    canManageUsers: false,
    canExportRaw: false,
    canViewRiskRegister: false,
    canViewCompliance: false,
    canViewAnalytics: false,
  },
};

export interface RolePermissions {
  canSubmitReports: boolean;
  canApproveReports: boolean;
  canViewVerifQueue: boolean;
  canViewAuditLog: boolean;
  canManageUsers: boolean;
  canExportRaw: boolean;
  canViewRiskRegister: boolean;
  canViewCompliance: boolean;
  canViewAnalytics: boolean;
}

/**
 * Check if a user role has a specific permission
 * @param role - The user role to check
 * @param permission - The permission key to check
 * @returns true if the role has the permission, false otherwise
 */
export function hasPermission(role: UserRole, permission: keyof RolePermissions): boolean {
  return USER_ROLE_PERMISSIONS[role][permission];
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  organization: string | null;
  /** Affiliation (M01). Grants nothing by itself; see UserScope. */
  institution_id?: number | null;
  district_id?: number | null;
  department: string | null;
  phone: string | null;
  is_active: boolean;
  suspended_at: string | null;
  suspended_by: string | null;
  suspension_reason: string | null;
  suspension_end_date: string | null;
  last_login: string | null;
  avatar_initials: string;
  created_at: string;
  updated_at: string;
}

export type AccountStatus = 'active' | 'deactivated' | 'suspended' | 'suspended_expired';

export interface AccountStatusInfo {
  status: AccountStatus;
  message: string;
  canLogin: boolean;
  suspendedBy?: string;
  suspensionReason?: string;
  suspensionEndDate?: string;
}

/**
 * Get account status information for a user profile
 * @param profile - The user profile to check
 * @returns AccountStatusInfo object with status details
 */
export function getAccountStatus(profile: UserProfile): AccountStatusInfo {
  // Check if account is deactivated
  if (!profile.is_active) {
    return {
      status: 'deactivated',
      message: 'This account has been deactivated by an administrator.',
      canLogin: false,
    };
  }

  // Check if account is suspended
  if (profile.suspended_at) {
    // Check if suspension has expired
    if (profile.suspension_end_date) {
      const endDate = new Date(profile.suspension_end_date);
      const now = new Date();

      if (endDate < now) {
        return {
          status: 'suspended_expired',
          message: 'Account suspension has expired and will be automatically reactivated.',
          canLogin: true,
        };
      }

      return {
        status: 'suspended',
        message: `This account is suspended until ${endDate.toLocaleDateString()}.`,
        canLogin: false,
        suspendedBy: profile.suspended_by || undefined,
        suspensionReason: profile.suspension_reason || undefined,
        suspensionEndDate: profile.suspension_end_date,
      };
    }

    // Indefinite suspension
    return {
      status: 'suspended',
      message:
        'This account is suspended indefinitely. Contact an administrator for more information.',
      canLogin: false,
      suspendedBy: profile.suspended_by || undefined,
      suspensionReason: profile.suspension_reason || undefined,
    };
  }

  // Account is active
  return {
    status: 'active',
    message: 'Account is active and in good standing.',
    canLogin: true,
  };
}

// ── INDICATORS ───────────────────────────────────────────────

export type IndicatorStatus = 'on-track' | 'at-risk' | 'behind';
export type IndicatorTier = 'headline' | 'component' | 'complementary' | 'binary';
export type GBFGoal = 'A' | 'B' | 'C' | 'D';

export interface Indicator {
  id: number;
  name: string;
  /** M02: reports on this indicator need NISR statistical sign-off. */
  requires_statistical_validation?: boolean;
  definition: string;
  tier: IndicatorTier;
  nbsap_target_id: number;
  nbsap_target?: string; // e.g. "Target 1"
  target_2030: string;
  baseline: string;
  midterm: string;
  final_target: string;
  current_value: string;
  progress: number;
  status: IndicatorStatus;
  km_gbf: string;
  periodicity: string;
  data_source: string;
  responsible: string[];
  /** M05: breakdowns a report must give (NULL = not decided). */
  disaggregations?: string[] | null;
  /** M05: false for duplicates kept for history. */
  in_use?: boolean;
  /** Measurement unit for reported values (e.g. '%', 'ha', 'count'). */
  unit?: string | null;
  created_at: string;
  updated_at: string;
}

// ── M05: indicator reference data ─────────────────────────────
export interface DisaggregationDimension {
  code: string;
  label: string;
  description: string | null;
  fields: { key: string; label: string }[];
  ordinal: number;
}

export interface NationalTier {
  tier: number;
  name: string;
  description: string;
}

export interface ValidationRouteStep {
  code: string;
  name: string;
  condition: string;
}

/** One row of v_indicator_reference: everything a reference sheet shows. */
export interface IndicatorReference {
  id: number;
  name: string;
  definition: string | null;
  km_gbf_type: IndicatorTier;
  km_gbf: string | null;
  national_tier: number | null;
  national_tier_name: string | null;
  nbsap_target_id: number | null;
  target_title: string | null;
  unit: string | null;
  formula: string | null;
  methodology: string | null;
  data_source: string | null;
  periodicity: string | null;
  lead_institution_id: number | null;
  lead_institution_code: string | null;
  lead_institution_name: string | null;
  responsible: string[] | null;
  rbis_code: string | null;
  disaggregations: string[] | null;
  baseline: string | null;
  midterm: string | null;
  target_2030: string | null;
  requires_statistical_validation: boolean;
  validation_route: ValidationRouteStep[];
  in_use: boolean;
  duplicate_of: number | null;
  reference_status: 'draft' | 'approved';
  reference_note: string | null;
  reference_approved_at: string | null;
  gaps: string[];
  complete: boolean;
  sheet_methodology: string | null;
  sheet_disaggregation: string | null;
  sheet_data_sources: string | null;
  sheet_baseline_and_targets: string | null;
  sheet_frequency: string | null;
  sheet_lead: string | null;
  sheet_collaborators: string | null;
  sheet_source: string | null;
}

/** Fields an administrator edits (the rest is computed). */
export type IndicatorReferenceEdit = Partial<{
  definition: string;
  unit: string;
  formula: string;
  methodology: string;
  data_source: string;
  periodicity: string;
  national_tier: number;
  lead_institution_id: number;
  rbis_code: string;
  disaggregations: string[];
  requires_statistical_validation: boolean;
  in_use: boolean;
  reference_status: 'draft' | 'approved';
}>;

export interface NBSAPTarget {
  id: number;
  goal: GBFGoal;
  title: string;
  description: string;
  baseline: string;
  timeline_milestones?: string;
  progress: number;
  goal_color: { bg: string; text: string };
  headline_indicator?: string;
  component_indicators?: string[];
  complementary_indicators?: string[];
  strategic_actions?: string[];
  indicators?: Indicator[];
  responsible_stakeholders?: string[];
  total_reports?: number;
  approved_reports?: number;
  pending_reports?: number;
  report_completion_rate?: number;
  created_at: string;
  updated_at: string;
}

// ── TOOLKIT REPORTS ──────────────────────────────────────────

// ── M01: INSTITUTIONS AND ACCESS SCOPE ──────────────────────

export type InstitutionCategory =
  | 'Ministries'
  | 'Authorities'
  | 'Boards'
  | 'Agencies and other public institutions'
  | 'Local government'
  | 'Development partners and international organisations'
  | 'NGOs and civil society'
  | 'Academia and research'
  | 'Private sector';

export interface Institution {
  id: number;
  code: string;
  name: string;
  category: InstitutionCategory;
  responsibilities: string[];
  target_ids: number[];
  tool_ids: string[];
  /** True for District Authorities: scopes and reports must name a district. */
  covers_all_districts: boolean;
  is_active: boolean;
}

export type ScopeRole =
  | 'data_entry'
  | 'institution_admin'
  | 'district_validator'
  | 'ministry_validator'
  | 'nisr_validator'
  | 'rlmua_validator'
  | 'rema_verifier';

export const SCOPE_ROLE_LABELS: Record<ScopeRole, string> = {
  data_entry: 'Data entry',
  institution_admin: 'Institution administrator',
  district_validator: 'District validator',
  ministry_validator: 'Ministry / institution validator',
  nisr_validator: 'NISR validator (statistics)',
  rlmua_validator: 'RLMUA validator (spatial data)',
  rema_verifier: 'REMA verifier (publishes)',
};

// ── M02: MULTI-LEVEL VALIDATION ─────────────────────────────

export type WorkflowStatus =
  'draft' | 'submitted' | 'in_validation' | 'returned' | 'published' | 'rejected';

export interface ValidationStage {
  id: number;
  code: string;
  name: string;
  ordinal: number;
  scope_role: ScopeRole;
  applies_to:
    | 'all_reports'
    | 'district_reports'
    | 'institution_reports'
    | 'flagged_indicators'
    | 'spatial_reports';
  scope_match: 'report_district' | 'report_institution' | 'national';
  institution_code: string | null;
  is_active: boolean;
}

export interface ReportHistoryEntry {
  id: number;
  report_id: string;
  action: 'submit' | 'approve' | 'publish' | 'return' | 'reject' | 'resubmit' | string;
  from_status: WorkflowStatus | null;
  to_status: WorkflowStatus;
  stage_id: number | null;
  next_stage_id: number | null;
  note: string | null;
  actor: string | null;
  actor_profile?: { full_name: string | null; email: string } | null;
  created_at: string;
}

export interface UserScope {
  id: number;
  user_id: string;
  scope_role: ScopeRole;
  institution_id: number;
  district_id: number | null;
  sector_id: number | null;
  granted_by: string | null;
  granted_at: string;
}

export interface StrategicAction {
  id: number;
  target_id: number;
  ordinal: number;
  action: string;
  data_sources: string[];
  /** Responsible parties as written in the NBSAP; institution_id when it is one institution. */
  institutions: { label: string; institution_id: number | null }[];
}

export type ReportType = 'T01' | 'T02' | 'T03' | 'T04';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface ToolkitReport {
  id: string;
  tool_id: ReportType;
  tool_name: string;
  submitted_by: string;
  submitted_by_profile?: UserProfile;
  /** Derived from workflow_status by the database (published -> approved). */
  status: SubmissionStatus;
  workflow_status?: WorkflowStatus;
  current_stage_id?: number | null;
  route?: number[] | null;
  returned_at_stage_id?: number | null;
  last_action?: string | null;
  published_at?: string | null;
  institution_id?: number | null;
  district_id?: number | null;
  reviewed_by: string | null;
  reviewed_by_profile?: UserProfile;
  reviewed_at: string | null;
  review_note: string | null;
  period: string | null;
  form_data: Record<string, unknown>;
  attachments: ReportAttachment[];
  district: string | null;
  institution: string | null;
  nbsap_target_id: number | null;
  /** Lead institution that validates before REMA (migration 049). */
  lead_institution_id?: number | null;
  /** Organisation not in the list, entered by the lead (049). */
  collaborator_other?: string | null;
  nbsap_target?: { id: number; title: string; progress: number; goal: string } | null;
  indicator_id?: number | null;
  nbsap_indicator?: {
    id: number;
    name: string;
    tier: string;
    baseline: string;
    target_2030: string;
    definition: string;
    periodicity: string;
  } | null;
  /** M04: warnings recorded by the database on submission (e.g. a 50% jump). */
  quality_flags?: QualityFlag[];
  /** M04: the submitter's checklist confirmation (author and time set by the database). */
  dqa_declaration?: DqaDeclaration | null;
  submitted_at: string;
  created_at: string;
  updated_at: string;
}

// ── M04: data quality ──────────────────────────────────────────
export type QualityFlagCode =
  | 'period_missing'
  | 'period_format'
  | 'period_range'
  | 'period_future'
  | 'not_a_number'
  | 'below_min'
  | 'above_max'
  | 'disbursed_exceeds_allocated'
  | 'no_target'
  | 'no_indicator'
  | 'jump';

export interface QualityFlag {
  code: QualityFlagCode | string;
  /** error = submission refused; warning = recorded and shown to validators. */
  severity: 'error' | 'warning';
  field?: string;
  message: string;
  previous?: number;
  current?: number;
  change_pct?: number;
  previous_period?: string;
  previous_report_id?: string;
}

export interface DqaChecklistItem {
  id: number;
  ordinal: number;
  text: string;
  source: string | null;
  is_active: boolean;
}

export interface DqaDeclaration {
  declared: boolean;
  /** Ids of the confirmed checklist items. */
  items: number[];
  declared_by?: string;
  declared_at?: string;
}

export interface ReportAttachment {
  id?: string;
  name: string;
  ext: string;
  size: number;
  storage_path?: string;
  data_url?: string; // temporary for upload
  evidence_type?: string; // see EVIDENCE_TYPES in utils/evidence.ts
  description?: string; // what the file shows; required when evidence_type is 'other'
}

// ── DISTRICTS ────────────────────────────────────────────────

export type DistrictStatus = 'submitted' | 'pending' | 'missing';

export interface District {
  id: number;
  name: string;
  province_id: number;
  province?: Province;
  status: DistrictStatus;
  compliance: number;
  forest_cover: number;
  latitude?: number;
  longitude?: number;
  elevation?: number;
  wetland_area?: number;
  created_at: string;
  updated_at: string;
}

export interface Province {
  id: number;
  name: string;
}

// ── RISK REGISTER ────────────────────────────────────────────

export type RiskLevel = 'High' | 'Medium' | 'Low';

export interface Risk {
  id: string;
  description: string;
  category: string;
  likelihood: string;
  impact: string;
  level: RiskLevel;
  mitigation: string;
  owner: string;
  is_live: boolean;
  created_at: string;
  updated_at: string;
}

// ── COMPLIANCE ───────────────────────────────────────────────

export interface ComplianceRecord {
  id: string;
  title: string;
  description: string | null;
  severity: 'High' | 'Medium' | 'Low';
  district: string | null;
  flagged_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
  is_resolved: boolean;
  created_at: string;
}

// ── NOTIFICATIONS ────────────────────────────────────────────

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
  is_read: boolean;
  action_tab: string | null;
  action_label: string | null;
  created_at: string;
}

export interface NotificationPreferences {
  user_id: string;
  email: string | null;
  phone: string | null;
  sub_overdue: boolean;
  sub_compliance: boolean;
  compliance_threshold: number;
  sub_deadlines: boolean;
  deadline_days: number;
  sub_pending: boolean;
  sub_finance: boolean;
  sub_risk: boolean;
  watchlist_indicators: number[];
}

// ── AUDIT LOG ────────────────────────────────────────────────

export interface AuditEntry {
  id: string;
  user_id: string;
  action_type: string;
  action: string;
  detail: string | null;
  role: string | null;
  ip_address: string | null;
  created_at: string;
  profile?: UserProfile;
}

// ── DASHBOARD STATS ──────────────────────────────────────────

export interface DashboardStats {
  totalTargets: number;
  totalSubmissions: number;
  activeDistricts: string;
  missingDistricts: number;
  complianceIssues: number;
  onTrackIndicators: number;
  atRiskIndicators: number;
  behindIndicators: number;
  avgProgress: number;
  forestHa: number;
  wetlandHa: number;
  hwcIncidents: number;
  financeAllocated: number;
  financeDisbursed: number;
  reportsByTool: Record<ReportType, number>;
  pendingVerifications: number;
  totalIndicators: number;
  headlineIndicators: number;
  componentIndicators: number;
  binaryIndicators: number;
}

// ── USER SETTINGS ────────────────────────────────────────────

export interface UserSettings {
  user_id: string;
  show_live_stats: boolean;
  animate_bars: boolean;
  compact_sidebar: boolean;
  auto_refresh: boolean;
  show_baseline: boolean;
  require_verification: boolean;
  species_fuzzing: boolean;
  mask_species_names: boolean;
  restrict_raw_export: boolean;
  log_exports: boolean;
  language: string;
}

// ── API RESPONSES ────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  count?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  count: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ── AUTH ─────────────────────────────────────────────────────

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface SignupData extends LoginCredentials {
  full_name: string;
  /** Requested institution (M01). Approval and scope come from an administrator. */
  institution_code?: string;
  district_id?: number;
  organization?: string;
  department?: string;
}

export interface AuthState {
  user: UserProfile | null;
  session: import('@supabase/supabase-js').Session | null;
  loading: boolean;
  permissions: RolePermissions | null;
}

// ── AUTOMATIC REPORTING ──────────────────────────────────────

export * from './automaticReporting';

// ── NBSAP 2025-2030 links (migration 048) ─────────────────────
export interface NbsapInstitutionRef {
  code: string;
  name: string;
  activities: number;
}

/** One row of v_target_nbsap_links. */
export interface TargetNbsapLinks {
  target_id: number;
  title: string;
  budget_usd: number | null;
  budget_rwf: number | null;
  budget_source: string | null;
  lead_institutions: NbsapInstitutionRef[];
  collaborating_institutions: NbsapInstitutionRef[];
  activity_count: number;
  indicator_count: number;
  framework_lead: string | null;
  reported_budget_rwf: number;
}

/** One row of v_reporting_chain: module -> stakeholder -> target. */
export interface ReportingChainRow {
  tool_id: string;
  institution_id: number;
  institution_code: string;
  institution_name: string;
  category: string;
  target_id: number;
  /** lead / collaborator in the NBSAP sectoral plans, or assigned otherwise. */
  role: 'lead' | 'collaborator' | 'assigned';
  lead_activities: number;
  collaborator_activities: number;
  target_title: string;
  lead_institutions: NbsapInstitutionRef[];
  indicator_count: number;
  budget_usd: number | null;
  budget_rwf: number | null;
}

export interface NbsapSectorActivity {
  id: number;
  sector: string;
  source_table: string;
  item_no: number;
  activity: string;
  start_year: number | null;
  end_year: number | null;
  target_source: 'stated' | 'section' | 'none';
  parties: { role: 'lead' | 'collaborator'; label: string; institution_id: number | null }[];
  targets: { target_id: number }[];
}
