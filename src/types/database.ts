
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "public": {
          Tables: {
            "asset_derivatives": {
                  Row: {
                    "asset_id": string,"content_text": string | null,"created_at": string,"derivative_kind": string,"height": number | null,"id": string,"owner_id": string,"processor_version": string,"sha256": string | null,"storage_bucket": string | null,"storage_object_path": string | null,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id": string,"content_text"?: string | null,"created_at"?: string,"derivative_kind": string,"height"?: number | null,"id"?: string,"owner_id": string,"processor_version": string,"sha256"?: string | null,"storage_bucket"?: string | null,"storage_object_path"?: string | null,"width"?: number | null
                  }
                  Update: {
                    "asset_id"?: string,"content_text"?: string | null,"created_at"?: string,"derivative_kind"?: string,"height"?: number | null,"id"?: string,"owner_id"?: string,"processor_version"?: string,"sha256"?: string | null,"storage_bucket"?: string | null,"storage_object_path"?: string | null,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "asset_derivatives_owner_asset_fkey"
      columns: ["owner_id","asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"asset_links": {
                  Row: {
                    "asset_id": string,"context": string | null,"conversation_id": string | null,"created_at": string,"id": string,"import_file_id": string | null,"message_revision_id": string | null,"owner_id": string,"relation_kind": string,"source_page": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id": string,"context"?: string | null,"conversation_id"?: string | null,"created_at"?: string,"id"?: string,"import_file_id"?: string | null,"message_revision_id"?: string | null,"owner_id": string,"relation_kind": string,"source_page"?: number | null
                  }
                  Update: {
                    "asset_id"?: string,"context"?: string | null,"conversation_id"?: string | null,"created_at"?: string,"id"?: string,"import_file_id"?: string | null,"message_revision_id"?: string | null,"owner_id"?: string,"relation_kind"?: string,"source_page"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "asset_links_owner_asset_fkey"
      columns: ["owner_id","asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "asset_links_owner_conversation_fkey"
      columns: ["owner_id","conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "asset_links_owner_import_file_fkey"
      columns: ["owner_id","import_file_id"]
isOneToOne: false
      referencedRelation: "import_files"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "asset_links_owner_message_revision_fkey"
      columns: ["owner_id","message_revision_id"]
isOneToOne: false
      referencedRelation: "message_revisions"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"assets": {
                  Row: {
                    "byte_size": number | null,"created_at": string,"first_seen_import_file_id": string | null,"height": number | null,"id": string,"mime_type": string | null,"missing": boolean,"missing_reason": string | null,"origin": string,"original_name": string,"owner_id": string,"page_count": number | null,"sha256": string | null,"storage_bucket": string | null,"storage_object_path": string | null,"updated_at": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "byte_size"?: number | null,"created_at"?: string,"first_seen_import_file_id"?: string | null,"height"?: number | null,"id"?: string,"mime_type"?: string | null,"missing"?: boolean,"missing_reason"?: string | null,"origin": string,"original_name": string,"owner_id": string,"page_count"?: number | null,"sha256"?: string | null,"storage_bucket"?: string | null,"storage_object_path"?: string | null,"updated_at"?: string,"width"?: number | null
                  }
                  Update: {
                    "byte_size"?: number | null,"created_at"?: string,"first_seen_import_file_id"?: string | null,"height"?: number | null,"id"?: string,"mime_type"?: string | null,"missing"?: boolean,"missing_reason"?: string | null,"origin"?: string,"original_name"?: string,"owner_id"?: string,"page_count"?: number | null,"sha256"?: string | null,"storage_bucket"?: string | null,"storage_object_path"?: string | null,"updated_at"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_owner_import_file_fkey"
      columns: ["owner_id","first_seen_import_file_id"]
isOneToOne: false
      referencedRelation: "import_files"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"kind": string,"name": string,"owner_id": string,"parent_id": string | null,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"kind"?: string,"name": string,"owner_id": string,"parent_id"?: string | null,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"kind"?: string,"name"?: string,"owner_id"?: string,"parent_id"?: string | null,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "categories_owner_parent_fkey"
      columns: ["owner_id","parent_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"conversation_category_links": {
                  Row: {
                    "category_id": string,"confidence": number | null,"confirmed_by_user": boolean,"conversation_id": string,"created_at": string,"id": string,"is_primary": boolean,"owner_id": string,"reason": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"confidence"?: number | null,"confirmed_by_user"?: boolean,"conversation_id": string,"created_at"?: string,"id"?: string,"is_primary"?: boolean,"owner_id": string,"reason"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"confidence"?: number | null,"confirmed_by_user"?: boolean,"conversation_id"?: string,"created_at"?: string,"id"?: string,"is_primary"?: boolean,"owner_id"?: string,"reason"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_category_links_owner_category_fkey"
      columns: ["owner_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "conversation_category_links_owner_conversation_fkey"
      columns: ["owner_id","conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"conversation_tag_links": {
                  Row: {
                    "confidence": number | null,"confirmed_by_user": boolean,"conversation_id": string,"created_at": string,"id": string,"owner_id": string,"reason": string | null,"tag_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confidence"?: number | null,"confirmed_by_user"?: boolean,"conversation_id": string,"created_at"?: string,"id"?: string,"owner_id": string,"reason"?: string | null,"tag_id": string,"updated_at"?: string
                  }
                  Update: {
                    "confidence"?: number | null,"confirmed_by_user"?: boolean,"conversation_id"?: string,"created_at"?: string,"id"?: string,"owner_id"?: string,"reason"?: string | null,"tag_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_tag_links_owner_conversation_fkey"
      columns: ["owner_id","conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "conversation_tag_links_owner_tag_fkey"
      columns: ["owner_id","tag_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "content_sha256": string,"created_at": string,"external_conversation_id": string,"id": string,"import_completeness": string,"owner_id": string,"raw_import_file_id": string | null,"raw_import_run_id": string,"source_account_key": string,"source_created_at": string | null,"source_kind": string,"source_updated_at": string | null,"source_url": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content_sha256": string,"created_at"?: string,"external_conversation_id": string,"id"?: string,"import_completeness"?: string,"owner_id": string,"raw_import_file_id"?: string | null,"raw_import_run_id": string,"source_account_key"?: string,"source_created_at"?: string | null,"source_kind": string,"source_updated_at"?: string | null,"source_url"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "content_sha256"?: string,"created_at"?: string,"external_conversation_id"?: string,"id"?: string,"import_completeness"?: string,"owner_id"?: string,"raw_import_file_id"?: string | null,"raw_import_run_id"?: string,"source_account_key"?: string,"source_created_at"?: string | null,"source_kind"?: string,"source_updated_at"?: string | null,"source_url"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_owner_file_fkey"
      columns: ["owner_id","raw_import_file_id"]
isOneToOne: false
      referencedRelation: "import_files"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "conversations_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_owner_run_fkey"
      columns: ["owner_id","raw_import_run_id"]
isOneToOne: false
      referencedRelation: "import_runs"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"import_files": {
                  Row: {
                    "byte_size": number | null,"created_at": string,"file_kind": string,"id": string,"import_run_id": string,"mime_type": string | null,"missing_reason": string | null,"original_name": string,"owner_id": string,"relative_path": string,"sha256": string | null,"status": string,"storage_bucket": string | null,"storage_object_path": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "byte_size"?: number | null,"created_at"?: string,"file_kind": string,"id"?: string,"import_run_id": string,"mime_type"?: string | null,"missing_reason"?: string | null,"original_name": string,"owner_id": string,"relative_path": string,"sha256"?: string | null,"status"?: string,"storage_bucket"?: string | null,"storage_object_path"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "byte_size"?: number | null,"created_at"?: string,"file_kind"?: string,"id"?: string,"import_run_id"?: string,"mime_type"?: string | null,"missing_reason"?: string | null,"original_name"?: string,"owner_id"?: string,"relative_path"?: string,"sha256"?: string | null,"status"?: string,"storage_bucket"?: string | null,"storage_object_path"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "import_files_owner_run_fkey"
      columns: ["owner_id","import_run_id"]
isOneToOne: false
      referencedRelation: "import_runs"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"import_jobs": {
                  Row: {
                    "attempts": number,"created_at": string,"cursor_position": number,"id": string,"import_run_id": string,"last_error_code": string | null,"last_error_summary": string | null,"lease_expires_at": string | null,"lease_token": string | null,"owner_id": string,"processed_items": number,"status": string,"total_items": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"cursor_position"?: number,"id"?: string,"import_run_id": string,"last_error_code"?: string | null,"last_error_summary"?: string | null,"lease_expires_at"?: string | null,"lease_token"?: string | null,"owner_id": string,"processed_items"?: number,"status"?: string,"total_items"?: number,"updated_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"cursor_position"?: number,"id"?: string,"import_run_id"?: string,"last_error_code"?: string | null,"last_error_summary"?: string | null,"lease_expires_at"?: string | null,"lease_token"?: string | null,"owner_id"?: string,"processed_items"?: number,"status"?: string,"total_items"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "import_jobs_owner_run_fkey"
      columns: ["owner_id","import_run_id"]
isOneToOne: true
      referencedRelation: "import_runs"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"import_runs": {
                  Row: {
                    "archive_bucket": string | null,"archive_object_path": string | null,"archive_sha256": string | null,"completed_at": string | null,"created_at": string,"failed_files": number,"id": string,"idempotency_key": string,"invalid_files": number,"last_error_code": string | null,"last_error_summary": string | null,"missing_files": number,"owner_id": string,"processed_files": number,"source_account_key": string,"source_kind": string,"started_at": string | null,"status": string,"total_bytes": number,"total_files": number,"updated_at": string,"valid_files": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archive_bucket"?: string | null,"archive_object_path"?: string | null,"archive_sha256"?: string | null,"completed_at"?: string | null,"created_at"?: string,"failed_files"?: number,"id"?: string,"idempotency_key": string,"invalid_files"?: number,"last_error_code"?: string | null,"last_error_summary"?: string | null,"missing_files"?: number,"owner_id": string,"processed_files"?: number,"source_account_key"?: string,"source_kind": string,"started_at"?: string | null,"status"?: string,"total_bytes"?: number,"total_files"?: number,"updated_at"?: string,"valid_files"?: number
                  }
                  Update: {
                    "archive_bucket"?: string | null,"archive_object_path"?: string | null,"archive_sha256"?: string | null,"completed_at"?: string | null,"created_at"?: string,"failed_files"?: number,"id"?: string,"idempotency_key"?: string,"invalid_files"?: number,"last_error_code"?: string | null,"last_error_summary"?: string | null,"missing_files"?: number,"owner_id"?: string,"processed_files"?: number,"source_account_key"?: string,"source_kind"?: string,"started_at"?: string | null,"status"?: string,"total_bytes"?: number,"total_files"?: number,"updated_at"?: string,"valid_files"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "import_runs_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"message_revisions": {
                  Row: {
                    "content_json": NonNullable<Json>,"content_sha256": string,"created_at": string,"extracted_text": string | null,"id": string,"import_run_id": string,"is_current": boolean,"message_id": string,"observed_at": string,"owner_id": string,"revision_number": number,"source_created_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "content_json": NonNullable<Json>,"content_sha256": string,"created_at"?: string,"extracted_text"?: string | null,"id"?: string,"import_run_id": string,"is_current"?: boolean,"message_id": string,"observed_at"?: string,"owner_id": string,"revision_number": number,"source_created_at"?: string | null
                  }
                  Update: {
                    "content_json"?: NonNullable<Json>,"content_sha256"?: string,"created_at"?: string,"extracted_text"?: string | null,"id"?: string,"import_run_id"?: string,"is_current"?: boolean,"message_id"?: string,"observed_at"?: string,"owner_id"?: string,"revision_number"?: number,"source_created_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_revisions_owner_import_fkey"
      columns: ["owner_id","import_run_id"]
isOneToOne: false
      referencedRelation: "import_runs"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "message_revisions_owner_message_fkey"
      columns: ["owner_id","message_id"]
isOneToOne: false
      referencedRelation: "messages"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "branch_key": string,"conversation_id": string,"created_at": string,"external_message_id": string,"first_seen_import_run_id": string,"id": string,"owner_id": string,"parent_message_id": string | null,"role": string,"sequence_index": number,"source_created_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_key"?: string,"conversation_id": string,"created_at"?: string,"external_message_id": string,"first_seen_import_run_id": string,"id"?: string,"owner_id": string,"parent_message_id"?: string | null,"role": string,"sequence_index": number,"source_created_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "branch_key"?: string,"conversation_id"?: string,"created_at"?: string,"external_message_id"?: string,"first_seen_import_run_id"?: string,"id"?: string,"owner_id"?: string,"parent_message_id"?: string | null,"role"?: string,"sequence_index"?: number,"source_created_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_owner_conversation_fkey"
      columns: ["owner_id","conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "messages_owner_import_fkey"
      columns: ["owner_id","first_seen_import_run_id"]
isOneToOne: false
      referencedRelation: "import_runs"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "messages_parent_same_conversation_fkey"
      columns: ["owner_id","conversation_id","parent_message_id"]
isOneToOne: false
      referencedRelation: "messages"
      referencedColumns: ["owner_id","conversation_id","id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [

                  ]
                },"tags": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"name": string,"owner_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name": string,"owner_id": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"owner_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tags_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_settings": {
                  Row: {
                    "created_at": string,"excluded_sources": NonNullable<Json>,"locale": string,"monthly_api_budget": number | null,"owner_id": string,"recall_enabled": boolean,"recall_frequency": string,"storage_budget_bytes": number | null,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"excluded_sources"?: NonNullable<Json>,"locale"?: string,"monthly_api_budget"?: number | null,"owner_id": string,"recall_enabled"?: boolean,"recall_frequency"?: string,"storage_budget_bytes"?: number | null,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"excluded_sources"?: NonNullable<Json>,"locale"?: string,"monthly_api_budget"?: number | null,"owner_id"?: string,"recall_enabled"?: boolean,"recall_frequency"?: string,"storage_budget_bytes"?: number | null,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_settings_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "category_breadcrumbs": {
                  Row: {
                    "breadcrumb": string | null,"category_id": string | null,"depth": number | null,"name_path": (string)[] | null,"owner_id": string | null,"parent_id": string | null,"slug_path": (string)[] | null
                  }
                  ComputedFields: never
                  Relationships: [

                  ]
                }
          }
          Functions: {
            "ingest_message_revision": {
              Args: { p_content_json: Json; p_content_sha256: string; p_extracted_text: string | null; p_import_run_id: string; p_message_id: string; p_owner_id: string; p_source_created_at: string | null }
              Returns: string
            },
            "hybrid_search": {
              Args: { p_category_id?: string; p_current_only?: boolean; p_from?: string; p_limit?: number; p_offset?: number; p_query: string; p_tag_id?: string; p_to?: string }
              Returns: { category_path: string | null; conversation_id: string; evidence_revision_id: string | null; is_current: boolean; match_kinds: string[]; result_id: string; result_type: string; score: number; snippet: string; source_created_at: string | null; title: string }[]
            },
            "exact_search": {
              Args: { p_limit?: number; p_offset?: number; p_query: string }
              Returns: { conversation_id: string; evidence_revision_id: string | null; exact_score: number; is_current: boolean; result_id: string; result_type: string; snippet: string; source_created_at: string | null; title: string }[]
            }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {

          }
        }
} as const
