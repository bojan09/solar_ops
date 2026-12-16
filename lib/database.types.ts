// Generated from the Supabase schema (MCP generate_typescript_types), trimmed to the Database type. Regenerate after migrations.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: { PostgrestVersion: '17.1' };
  public: {
    Tables: {
      invitations: {
        Row: { created_at: string; created_by: string; email: string | null; expires_at: string; id: string; kind: string; max_uses: number | null; org_id: string; revoked_at: string | null; role: string; token_hash: string; uses: number };
        Insert: { created_at?: string; created_by?: string; email?: string | null; expires_at: string; id?: string; kind: string; max_uses?: number | null; org_id: string; revoked_at?: string | null; role: string; token_hash: string; uses?: number };
        Update: { created_at?: string; created_by?: string; email?: string | null; expires_at?: string; id?: string; kind?: string; max_uses?: number | null; org_id?: string; revoked_at?: string | null; role?: string; token_hash?: string; uses?: number };
        Relationships: [{ foreignKeyName: 'invitations_org_id_fkey'; columns: ['org_id']; isOneToOne: false; referencedRelation: 'organizations'; referencedColumns: ['id'] }];
      };
      memberships: {
        Row: { approved_at: string | null; approved_by: string | null; created_at: string; joined_via: string; org_id: string; role: string; status: string; updated_at: string; user_id: string };
        Insert: { approved_at?: string | null; approved_by?: string | null; created_at?: string; joined_via: string; org_id: string; role: string; status: string; updated_at?: string; user_id: string };
        Update: { approved_at?: string | null; approved_by?: string | null; created_at?: string; joined_via?: string; org_id?: string; role?: string; status?: string; updated_at?: string; user_id?: string };
        Relationships: [{ foreignKeyName: 'memberships_org_id_fkey'; columns: ['org_id']; isOneToOne: false; referencedRelation: 'organizations'; referencedColumns: ['id'] }];
      };
      organizations: {
        Row: { created_at: string; created_by: string; id: string; name: string; practice: boolean };
        Insert: { created_at?: string; created_by?: string; id?: string; name: string; practice?: boolean };
        Update: { created_at?: string; created_by?: string; id?: string; name?: string; practice?: boolean };
        Relationships: [];
      };
      plants: {
        Row: PlantRow;
        Insert: Partial<PlantRow> & { org_id: string; code: string; name: string };
        Update: Partial<PlantRow>;
        Relationships: [{ foreignKeyName: 'plants_org_id_fkey'; columns: ['org_id']; isOneToOne: false; referencedRelation: 'organizations'; referencedColumns: ['id'] }];
      };
      equipment_types: { Row: EquipmentTypeRow; Insert: Partial<EquipmentTypeRow> & { name: string; category: string; prefix: string; position_kind: string }; Update: Partial<EquipmentTypeRow>; Relationships: [] };
      equipment_models: { Row: ModelRow; Insert: Partial<ModelRow> & { org_id: string; type_id: string; manufacturer: string; model: string }; Update: Partial<ModelRow>; Relationships: [] };
      positions: { Row: PositionRow; Insert: Partial<PositionRow> & { org_id: string; plant_id: string; kind: string; code: string }; Update: Partial<PositionRow>; Relationships: [] };
      equipment: { Row: EquipmentRow; Insert: Partial<EquipmentRow> & { org_id: string; model_id: string }; Update: Partial<EquipmentRow>; Relationships: [] };
      installations: { Row: InstallationRow; Insert: Partial<InstallationRow> & { org_id: string; equipment_id: string; position_id: string }; Update: Partial<InstallationRow>; Relationships: [] };
      contacts: { Row: ContactRow; Insert: Partial<ContactRow> & { org_id: string; name: string }; Update: Partial<ContactRow>; Relationships: [] };
      org_settings: { Row: { org_id: string; activity_at: string; tariff_mkd_mwh: number; priority_thresholds: { medium: number; high: number; critical: number }; fault_counter: number; wo_counter: number; alarm_auto_fault: string[]; yield_kwh_kwp_day: number[]; updated_at: string; updated_by: string | null }; Insert: never; Update: never; Relationships: [] };
      faults: { Row: FaultRow; Insert: never; Update: never; Relationships: [] };
      work_orders: { Row: WorkOrderRow; Insert: never; Update: never; Relationships: [] };
      wo_events: { Row: WoEventRow; Insert: never; Update: never; Relationships: [] };
      notifications: { Row: NotificationRow; Insert: never; Update: { read_at?: string | null }; Relationships: [] };
      academy_paths: { Row: { id: string; role: Role; sort: number; title_mk: string; title_en: string; summary_mk: string; summary_en: string }; Insert: never; Update: never; Relationships: [] };
      academy_modules: { Row: { id: string; path_id: string; sort: number; title_mk: string; title_en: string; pass_pct: number }; Insert: never; Update: never; Relationships: [] };
      academy_lessons: { Row: { id: string; module_id: string; sort: number; help_slug: string; minutes: number }; Insert: never; Update: never; Relationships: [] };
      academy_questions: { Row: { id: number; module_id: string; sort: number; q_mk: string; q_en: string; options_mk: string[]; options_en: string[] }; Insert: never; Update: never; Relationships: [] };
      academy_progress: { Row: { org_id: string; user_id: string; lesson_id: string; done_at: string }; Insert: never; Update: never; Relationships: [] };
      academy_attempts: { Row: { id: number; org_id: string; user_id: string; module_id: string; score: number; total: number; passed: boolean; at: string }; Insert: never; Update: never; Relationships: [] };
      academy_assignments: { Row: { org_id: string; user_id: string; path_id: string; due_date: string | null; assigned_by: string | null; created_at: string }; Insert: never; Update: never; Relationships: [] };
      academy_certificates: { Row: { id: string; number: string; org_id: string; user_id: string; path_id: string; issued_at: string }; Insert: never; Update: never; Relationships: [] };
      push_subscriptions: { Row: { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; user_agent: string | null; created_at: string; last_ok_at: string | null; failures: number }; Insert: never; Update: never; Relationships: [] };
      production_daily: { Row: { id: string; org_id: string; plant_id: string; day: string; kwh: number; source: string; updated_at: string; updated_by: string | null }; Insert: never; Update: never; Relationships: [] };
      deadlines: { Row: DeadlineRow; Insert: { org_id: string; plant_id?: string | null; kind: string; title: string; due_date: string; notes?: string | null }; Update: { plant_id?: string | null; kind?: string; title?: string; due_date?: string; notes?: string | null; done_at?: string | null }; Relationships: [] };
      alarms: { Row: AlarmRow; Insert: never; Update: never; Relationships: [] };
      attachments: { Row: { id: string; org_id: string; owner_kind: string; owner_id: string; path: string; mime: string; size_bytes: number; caption: string | null; created_at: string; created_by: string | null }; Insert: { org_id: string; owner_kind: string; owner_id: string; path: string; mime: string; size_bytes: number; caption?: string | null }; Update: { caption?: string | null }; Relationships: [] };
      profiles: {
        Row: { created_at: string; email: string | null; full_name: string | null; id: string; phone: string | null; updated_at: string; lang: string; email_notify: boolean };
        Insert: { created_at?: string; email?: string | null; full_name?: string | null; id: string; phone?: string | null; updated_at?: string };
        Update: { created_at?: string; email?: string | null; full_name?: string | null; id?: string; phone?: string | null; updated_at?: string; lang?: string; email_notify?: boolean };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      accept_invitation: { Args: { p_token: string }; Returns: { org_id: string; org_name: string; role: string; status: string }[] };
      create_invitation: { Args: { p_days?: number; p_email?: string; p_kind: string; p_max_uses?: number; p_org: string; p_role: string }; Returns: { expires_at: string; invitation_id: string; token: string }[] };
      create_organization: { Args: { p_name: string }; Returns: { org_id: string; org_name: string }[] };
      install_equipment: { Args: { p_position: string; p_equipment: string; p_at?: string; p_disposition?: string; p_notes?: string }; Returns: string };
      remove_equipment: { Args: { p_position: string; p_at?: string; p_disposition?: string; p_notes?: string }; Returns: string };
      log_client_error: { Args: { p_kind: string; p_message: string; p_url?: string | null; p_stack?: string | null; p_ua?: string | null; p_release?: string | null }; Returns: undefined };
      delete_organization: { Args: { p_org: string; p_confirm: string }; Returns: undefined };
      delete_my_account: { Args: { p_confirm: string }; Returns: undefined };
      save_push_subscription: { Args: { p_endpoint: string; p_p256dh: string; p_auth: string; p_ua?: string | null }; Returns: undefined };
      delete_push_subscription: { Args: { p_endpoint: string }; Returns: undefined };
      vapid_public_key: { Args: Record<string, never>; Returns: string | null };
      apply_op: { Args: { p_op: string; p_kind: string; p_payload: Record<string, unknown> }; Returns: Record<string, unknown> };
      set_yield_table: { Args: { p_org: string; p_values: number[] }; Returns: undefined };
      import_production: { Args: { p_plant: string; p_source: string; p_rows: { day: string; kwh: number }[] }; Returns: { rows: number; created: number; updated: number } };
      delete_production: { Args: { p_plant: string; p_day: string }; Returns: undefined };
      plant_performance: { Args: { p_org: string; p_from: string; p_to: string }; Returns: { plant_id: string; kwp: number; days: number; actual_kwh: number; expected_kwh: number; ratio: number | null; expected_period_kwh: number }[] };
      downtime: { Args: { p_org: string; p_from: string }; Returns: { fault_id: string; plant_id: string; position_id: string | null; ancestors: string[]; kwp: number; start_at: string; end_at: string | null }[] };
      warranty_deadlines: { Args: { p_org: string; p_grace_days?: number }; Returns: { plant_id: string | null; model: string; due_date: string; units: number }[] };
      import_alarms: { Args: { p_plant: string; p_source: string; p_file: string; p_rows: Record<string, unknown>[] }; Returns: Record<string, number> };
      review_alarm: { Args: { p_alarm: string; p_decision: string; p_reason?: string | null }; Returns: string | null };
      assign_alarm: { Args: { p_alarm: string; p_position: string }; Returns: undefined };
      set_alarm_auto_fault: { Args: { p_org: string; p_levels: string[] }; Returns: undefined };
      generate_structure: { Args: { p_plant: string; p_blocks: number; p_inverters: number; p_mppts: number; p_strings: number; p_modules: number; p_inverter_kwp?: number; p_module_model?: string }; Returns: number };
      plant_tree: { Args: { p_plant: string }; Returns: TreeRow[] };
      report_fault: { Args: { p_plant: string; p_position: string | null; p_title: string; p_description?: string | null; p_severity?: string }; Returns: string };
      set_fault_status: { Args: { p_fault: string; p_status: string; p_note?: string | null }; Returns: undefined };
      create_work_order: { Args: { p_plant: string; p_position: string | null; p_title: string; p_description?: string | null; p_type?: string; p_priority?: string | null; p_assignee?: string | null; p_due?: string | null; p_faults?: string[] | null }; Returns: string };
      wo_transition: { Args: { p_wo: string; p_to: string; p_note?: string | null }; Returns: undefined };
      wo_assign: { Args: { p_wo: string; p_assignee: string | null; p_due?: string | null; p_priority?: string | null }; Returns: undefined };
      wo_comment: { Args: { p_wo: string; p_note: string }; Returns: undefined };
      update_settings: { Args: { p_org: string; p_tariff: number; p_thresholds: Json }; Returns: undefined };
      loss_preview: { Args: { p_plant: string; p_position?: string | null }; Returns: { kwp: number; kwh: number; mkd: number | null; priority: string }[] };
      org_money: { Args: { p_org: string }; Returns: Json };
      wo_money: { Args: { p_org: string; p_wo?: string | null }; Returns: { id: string; est_loss_mkd: number | null }[] };
      academy_mark_read: { Args: { p_org: string; p_lesson: string }; Returns: undefined };
      academy_submit_quiz: { Args: { p_org: string; p_module: string; p_answers: number[] }; Returns: Json };
      academy_issue_certificate: { Args: { p_org: string; p_path: string }; Returns: string };
      academy_assign: { Args: { p_org: string; p_user: string; p_path: string; p_due?: string | null }; Returns: undefined };
      academy_unassign: { Args: { p_org: string; p_user: string; p_path: string }; Returns: undefined };
      practice_start: { Args: { p_lang?: string }; Returns: string };
      practice_delete: { Args: Record<PropertyKey, never>; Returns: undefined };
      practice_status: { Args: Record<PropertyKey, never>; Returns: Json };
      import_structure: { Args: { p_plant: string; p_rows: Json }; Returns: Json };
      import_units: { Args: { p_plant: string; p_rows: Json }; Returns: Json };
      plant_totals: { Args: { p_plant: string }; Returns: PlantTotals[] };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

// Hand-maintained row types (kept identical to the generated shapes; numeric columns arrive as numbers).
export type PlantRow = {
  id: string; org_id: string; code: string; name: string; status: string;
  city: string | null; address: string | null; lat: number | null; lng: number | null; commissioned_on: string | null;
  mounting: string | null; dc_kwp: number | null; ac_kw: number | null; export_limit_kw: number | null;
  grid_point: string | null; voltage_level: string | null; dso: string | null; description: string | null;
  created_at: string; created_by: string | null; updated_at: string; updated_by: string | null;
};

type Stamps = { created_at: string; created_by: string | null; updated_at: string; updated_by: string | null };
export type FieldDef = { key: string; label: string; labelEn?: string; type: 'number' | 'text' | 'select' | 'date'; unit?: string; options?: string[]; required?: boolean; scope: 'model' | 'unit' };
export type EquipmentTypeRow = Stamps & { id: string; org_id: string | null; key: string | null; name: string; name_en: string | null; category: string; prefix: string; position_kind: string; fields: FieldDef[] };
export type ModelRow = Stamps & { id: string; org_id: string; type_id: string; manufacturer: string; model: string; specs: Record<string, string | number | null>; warranty_years: number | null; notes: string | null };
export type PositionRow = Stamps & { id: string; org_id: string; plant_id: string; parent_id: string | null; kind: string; code: string; name: string | null; type_id: string | null; design_model_id: string | null; module_count: number | null; dc_kwp: number | null; sort_key: number; notes: string | null; decommissioned_at: string | null };
export type EquipmentRow = Stamps & { id: string; org_id: string; model_id: string; serial: string | null; asset_code: string | null; condition: string; lifecycle: string; purchase_date: string | null; commissioned_on: string | null; warranty_until: string | null; specs: Record<string, string | number | null>; notes: string | null };
export type InstallationRow = Stamps & { id: string; org_id: string; equipment_id: string; position_id: string; installed_at: string; removed_at: string | null; reason: string; end_reason: string | null; notes: string | null };
export type TreeRow = { id: string; parent_id: string | null; kind: string; code: string; name: string | null; type_id: string | null; dc_kwp: number | null; decommissioned_at: string | null; mppts: number; strings: number; modules: number; equipment_id: string | null; serial: string | null; manufacturer: string | null; model: string | null; condition: string | null };
export type PlantTotals = { blocks: number; inverters: number; mppts: number; strings: number; modules: number; devices: number; installed: number; empty_inverters: number; dc_kwp: number; ac_kw: number };

export type ContactRow = Stamps & { id: string; org_id: string; kind: string; name: string; organisation: string | null; phone: string | null; phone2: string | null; email: string | null; notes: string | null; emergency: boolean; plant_ids: string[]; archived_at: string | null };

export type FaultRow = { id: string; org_id: string; number: string; plant_id: string; position_id: string | null; equipment_id: string | null; title: string; description: string | null; severity: string; status: string; source: string; work_order_id: string | null; reported_by: string | null; reported_at: string; closed_at: string | null; close_note: string | null; alarm_key?: string | null };
export type WorkOrderRow = { id: string; org_id: string; number: string; plant_id: string; position_id: string | null; equipment_id: string | null; type: string; title: string; description: string | null; priority: string; status: string; assignee_id: string | null; due_date: string | null; est_kwp: number | null; est_loss_kwh: number | null; est_loss_mkd?: number | null; started_at: string | null; completed_at: string | null; closed_at: string | null; completion_note: string | null; created_at: string; created_by: string | null; updated_at: string };
export type WoEventRow = { id: string; org_id: string; work_order_id: string; kind: string; from_status: string | null; to_status: string | null; note: string | null; actor_id: string | null; at: string; client_at?: string | null };

export type Role = 'owner' | 'technician' | 'viewer';
export type MembershipStatus = 'pending' | 'active' | 'removed';

export type AlarmRow = {
  id: string; org_id: string; plant_id: string; source: 'fusionsolar' | 'sma' | 'file'; file_name: string | null; occurred_at: string; cleared_at: string | null;
  serial: string | null; device: string | null; code: string | null; name: string; severity: 'critical' | 'major' | 'minor' | 'warning'; dedupe_key: string;
  position_id: string | null; equipment_id: string | null; matched_by: 'serial' | 'name' | 'manual' | null; status: 'review' | 'fault' | 'dismissed';
  fault_id: string | null; decided_by: string | null; decided_at: string | null; dismiss_reason: string | null; created_by: string | null; created_at: string;
};

export type DeadlineRow = {
  id: string; org_id: string; plant_id: string | null; kind: string; title: string; due_date: string; notes: string | null; done_at: string | null;
  created_at: string; created_by: string | null; updated_at: string; updated_by: string | null;
};

export type NotificationRow = { id: string; user_id: string; org_id: string; kind: string; title: string; body: string | null; link: string | null; created_at: string; read_at: string | null };
