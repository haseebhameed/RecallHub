export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      conversations: {
        Row: {
          content_sha256: string;
          created_at: string;
          external_conversation_id: string;
          id: string;
          import_completeness: string;
          owner_id: string;
          raw_import_file_id: string | null;
          raw_import_run_id: string;
          source_account_key: string;
          source_created_at: string | null;
          source_kind: string;
          source_updated_at: string | null;
          source_url: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          content_sha256: string;
          created_at?: string;
          external_conversation_id: string;
          id?: string;
          import_completeness?: string;
          owner_id: string;
          raw_import_file_id?: string | null;
          raw_import_run_id: string;
          source_account_key?: string;
          source_created_at?: string | null;
          source_kind: string;
          source_updated_at?: string | null;
          source_url?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          content_sha256?: string;
          created_at?: string;
          external_conversation_id?: string;
          id?: string;
          import_completeness?: string;
          owner_id?: string;
          raw_import_file_id?: string | null;
          raw_import_run_id?: string;
          source_account_key?: string;
          source_created_at?: string | null;
          source_kind?: string;
          source_updated_at?: string | null;
          source_url?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_owner_file_fkey";
            columns: ["owner_id", "raw_import_file_id"];
            isOneToOne: false;
            referencedRelation: "import_files";
            referencedColumns: ["owner_id", "id"];
          },
          {
            foreignKeyName: "conversations_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_owner_run_fkey";
            columns: ["owner_id", "raw_import_run_id"];
            isOneToOne: false;
            referencedRelation: "import_runs";
            referencedColumns: ["owner_id", "id"];
          },
        ];
      };
      import_files: {
        Row: {
          byte_size: number | null;
          created_at: string;
          file_kind: string;
          id: string;
          import_run_id: string;
          mime_type: string | null;
          missing_reason: string | null;
          original_name: string;
          owner_id: string;
          relative_path: string;
          sha256: string | null;
          status: string;
          storage_bucket: string | null;
          storage_object_path: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          byte_size?: number | null;
          created_at?: string;
          file_kind: string;
          id?: string;
          import_run_id: string;
          mime_type?: string | null;
          missing_reason?: string | null;
          original_name: string;
          owner_id: string;
          relative_path: string;
          sha256?: string | null;
          status?: string;
          storage_bucket?: string | null;
          storage_object_path?: string | null;
          updated_at?: string;
        };
        Update: {
          byte_size?: number | null;
          created_at?: string;
          file_kind?: string;
          id?: string;
          import_run_id?: string;
          mime_type?: string | null;
          missing_reason?: string | null;
          original_name?: string;
          owner_id?: string;
          relative_path?: string;
          sha256?: string | null;
          status?: string;
          storage_bucket?: string | null;
          storage_object_path?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "import_files_owner_run_fkey";
            columns: ["owner_id", "import_run_id"];
            isOneToOne: false;
            referencedRelation: "import_runs";
            referencedColumns: ["owner_id", "id"];
          },
        ];
      };
      import_runs: {
        Row: {
          archive_bucket: string | null;
          archive_object_path: string | null;
          archive_sha256: string | null;
          completed_at: string | null;
          created_at: string;
          failed_files: number;
          id: string;
          idempotency_key: string;
          invalid_files: number;
          last_error_code: string | null;
          last_error_summary: string | null;
          missing_files: number;
          owner_id: string;
          processed_files: number;
          source_account_key: string;
          source_kind: string;
          started_at: string | null;
          status: string;
          total_bytes: number;
          total_files: number;
          updated_at: string;
          valid_files: number;
        };
        ComputedFields: never;
        Insert: {
          archive_bucket?: string | null;
          archive_object_path?: string | null;
          archive_sha256?: string | null;
          completed_at?: string | null;
          created_at?: string;
          failed_files?: number;
          id?: string;
          idempotency_key: string;
          invalid_files?: number;
          last_error_code?: string | null;
          last_error_summary?: string | null;
          missing_files?: number;
          owner_id: string;
          processed_files?: number;
          source_account_key?: string;
          source_kind: string;
          started_at?: string | null;
          status?: string;
          total_bytes?: number;
          total_files?: number;
          updated_at?: string;
          valid_files?: number;
        };
        Update: {
          archive_bucket?: string | null;
          archive_object_path?: string | null;
          archive_sha256?: string | null;
          completed_at?: string | null;
          created_at?: string;
          failed_files?: number;
          id?: string;
          idempotency_key?: string;
          invalid_files?: number;
          last_error_code?: string | null;
          last_error_summary?: string | null;
          missing_files?: number;
          owner_id?: string;
          processed_files?: number;
          source_account_key?: string;
          source_kind?: string;
          started_at?: string | null;
          status?: string;
          total_bytes?: number;
          total_files?: number;
          updated_at?: string;
          valid_files?: number;
        };
        Relationships: [
          {
            foreignKeyName: "import_runs_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      message_revisions: {
        Row: {
          content_json: NonNullable<Json>;
          content_sha256: string;
          created_at: string;
          extracted_text: string | null;
          id: string;
          import_run_id: string;
          is_current: boolean;
          message_id: string;
          observed_at: string;
          owner_id: string;
          revision_number: number;
          source_created_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          content_json: NonNullable<Json>;
          content_sha256: string;
          created_at?: string;
          extracted_text?: string | null;
          id?: string;
          import_run_id: string;
          is_current?: boolean;
          message_id: string;
          observed_at?: string;
          owner_id: string;
          revision_number: number;
          source_created_at?: string | null;
        };
        Update: {
          content_json?: NonNullable<Json>;
          content_sha256?: string;
          created_at?: string;
          extracted_text?: string | null;
          id?: string;
          import_run_id?: string;
          is_current?: boolean;
          message_id?: string;
          observed_at?: string;
          owner_id?: string;
          revision_number?: number;
          source_created_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "message_revisions_owner_import_fkey";
            columns: ["owner_id", "import_run_id"];
            isOneToOne: false;
            referencedRelation: "import_runs";
            referencedColumns: ["owner_id", "id"];
          },
          {
            foreignKeyName: "message_revisions_owner_message_fkey";
            columns: ["owner_id", "message_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["owner_id", "id"];
          },
        ];
      };
      messages: {
        Row: {
          branch_key: string;
          conversation_id: string;
          created_at: string;
          external_message_id: string;
          first_seen_import_run_id: string;
          id: string;
          owner_id: string;
          parent_message_id: string | null;
          role: string;
          sequence_index: number;
          source_created_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          branch_key?: string;
          conversation_id: string;
          created_at?: string;
          external_message_id: string;
          first_seen_import_run_id: string;
          id?: string;
          owner_id: string;
          parent_message_id?: string | null;
          role: string;
          sequence_index: number;
          source_created_at?: string | null;
          updated_at?: string;
        };
        Update: {
          branch_key?: string;
          conversation_id?: string;
          created_at?: string;
          external_message_id?: string;
          first_seen_import_run_id?: string;
          id?: string;
          owner_id?: string;
          parent_message_id?: string | null;
          role?: string;
          sequence_index?: number;
          source_created_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_owner_conversation_fkey";
            columns: ["owner_id", "conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["owner_id", "id"];
          },
          {
            foreignKeyName: "messages_owner_import_fkey";
            columns: ["owner_id", "first_seen_import_run_id"];
            isOneToOne: false;
            referencedRelation: "import_runs";
            referencedColumns: ["owner_id", "id"];
          },
          {
            foreignKeyName: "messages_parent_same_conversation_fkey";
            columns: ["owner_id", "conversation_id", "parent_message_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["owner_id", "conversation_id", "id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_settings: {
        Row: {
          created_at: string;
          excluded_sources: NonNullable<Json>;
          locale: string;
          monthly_api_budget: number | null;
          owner_id: string;
          recall_enabled: boolean;
          recall_frequency: string;
          storage_budget_bytes: number | null;
          timezone: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          excluded_sources?: NonNullable<Json>;
          locale?: string;
          monthly_api_budget?: number | null;
          owner_id: string;
          recall_enabled?: boolean;
          recall_frequency?: string;
          storage_budget_bytes?: number | null;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          excluded_sources?: NonNullable<Json>;
          locale?: string;
          monthly_api_budget?: number | null;
          owner_id?: string;
          recall_enabled?: boolean;
          recall_frequency?: string;
          storage_budget_bytes?: number | null;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_settings_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;
type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer Row;
    }
    ? Row
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer Row;
      }
      ? Row
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer Insert;
    }
    ? Insert
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer Insert;
      }
      ? Insert
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer Update;
    }
    ? Update
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer Update;
      }
      ? Update
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
