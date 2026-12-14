export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      alerts: {
        Row: {
          created_at: string
          cta_href: string | null
          cta_label: string | null
          ends_at: string | null
          id: string
          is_active: boolean
          label: string | null
          language: string
          level: string
          message: string
          published_at: string
          starts_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cta_href?: string | null
          cta_label?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          label?: string | null
          language?: string
          level?: string
          message: string
          published_at?: string
          starts_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          cta_href?: string | null
          cta_label?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          label?: string | null
          language?: string
          level?: string
          message?: string
          published_at?: string
          starts_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          phone?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          phone?: string | null
        }
        Relationships: []
      }
      editor_mfa_email_codes: {
        Row: {
          attempts: number
          code_hmac: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hmac: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          session_id: string
          user_id: string
        }
        Update: {
          attempts?: number
          code_hmac?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          session_id?: string
          user_id?: string
        }
        Relationships: []
      }
      editor_mfa_verifications: {
        Row: {
          expires_at: string
          id: string
          method: string
          revoked_at: string | null
          session_id: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          id?: string
          method: string
          revoked_at?: string | null
          session_id: string
          user_id: string
          verified_at?: string
        }
        Update: {
          expires_at?: string
          id?: string
          method?: string
          revoked_at?: string | null
          session_id?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: []
      }
      editor_privilege_state: {
        Row: {
          roles_changed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          roles_changed_at?: string
          user_id: string
        }
        Update: {
          roles_changed_at?: string
          user_id?: string
        }
        Relationships: []
      }
      event_submissions: {
        Row: {
          ai_polished_description: string | null
          ai_polished_summary: string | null
          ai_quality_notes: string | null
          ai_seo_meta: string | null
          ai_seo_title: string | null
          categories: string[]
          category: string
          consent_editing: boolean
          consent_rights: boolean
          contact_name: string
          created_at: string
          description: string
          editor_notes: string | null
          email: string
          end_date: string | null
          english_approved: boolean
          english_approved_at: string | null
          english_draft_description: string | null
          english_draft_summary: string | null
          english_draft_title: string | null
          id: string
          image_urls: string[]
          language: string
          location: string
          maps_url: string | null
          organizer: string
          phone: string | null
          registration_url: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          show_email_public: boolean
          start_date: string
          status: Database["public"]["Enums"]["event_submission_status"]
          summary: string | null
          ticket_url: string | null
          time_text: string | null
          title: string
          updated_at: string
          upload_token: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          ai_polished_description?: string | null
          ai_polished_summary?: string | null
          ai_quality_notes?: string | null
          ai_seo_meta?: string | null
          ai_seo_title?: string | null
          categories?: string[]
          category: string
          consent_editing?: boolean
          consent_rights?: boolean
          contact_name: string
          created_at?: string
          description: string
          editor_notes?: string | null
          email: string
          end_date?: string | null
          english_approved?: boolean
          english_approved_at?: string | null
          english_draft_description?: string | null
          english_draft_summary?: string | null
          english_draft_title?: string | null
          id?: string
          image_urls?: string[]
          language?: string
          location: string
          maps_url?: string | null
          organizer: string
          phone?: string | null
          registration_url?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          show_email_public?: boolean
          start_date: string
          status?: Database["public"]["Enums"]["event_submission_status"]
          summary?: string | null
          ticket_url?: string | null
          time_text?: string | null
          title: string
          updated_at?: string
          upload_token?: string
          website?: string | null
        }
        Update: {
          ai_polished_description?: string | null
          ai_polished_summary?: string | null
          ai_quality_notes?: string | null
          ai_seo_meta?: string | null
          ai_seo_title?: string | null
          categories?: string[]
          category?: string
          consent_editing?: boolean
          consent_rights?: boolean
          contact_name?: string
          created_at?: string
          description?: string
          editor_notes?: string | null
          email?: string
          end_date?: string | null
          english_approved?: boolean
          english_approved_at?: string | null
          english_draft_description?: string | null
          english_draft_summary?: string | null
          english_draft_title?: string | null
          id?: string
          image_urls?: string[]
          language?: string
          location?: string
          maps_url?: string | null
          organizer?: string
          phone?: string | null
          registration_url?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          show_email_public?: boolean
          start_date?: string
          status?: Database["public"]["Enums"]["event_submission_status"]
          summary?: string | null
          ticket_url?: string | null
          time_text?: string | null
          title?: string
          updated_at?: string
          upload_token?: string
          website?: string | null
        }
        Relationships: []
      }
      food_drafts: {
        Row: {
          base_revision_id: string
          content: NonNullable<Json>
          created_at: string
          updated_at: string
          updated_by: string
          venue_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          base_revision_id: string
          content: NonNullable<Json>
          created_at?: string
          updated_at?: string
          updated_by: string
          venue_id: string
          version: number
        }
        Update: {
          base_revision_id?: string
          content?: NonNullable<Json>
          created_at?: string
          updated_at?: string
          updated_by?: string
          venue_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "food_drafts_base_revision_id_fkey"
            columns: ["base_revision_id"]
            isOneToOne: false
            referencedRelation: "food_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "food_drafts_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: true
            referencedRelation: "food_venues"
            referencedColumns: ["id"]
          },
        ]
      }
      food_media: {
        Row: {
          byte_size: number
          created_at: string
          created_by: string
          draft_path: string
          id: string
          mime_type: string
          sha256: string
        }
        ComputedFields: never
        Insert: {
          byte_size: number
          created_at?: string
          created_by: string
          draft_path: string
          id?: string
          mime_type: string
          sha256: string
        }
        Update: {
          byte_size?: number
          created_at?: string
          created_by?: string
          draft_path?: string
          id?: string
          mime_type?: string
          sha256?: string
        }
        Relationships: []
      }
      food_publish_state: {
        Row: {
          active_revision_id: string | null
          build_job_id: string | null
          generation: number
          id: boolean
          last_error: string | null
          last_published_at: string | null
          pending_revision_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_revision_id?: string | null
          build_job_id?: string | null
          generation?: number
          id?: boolean
          last_error?: string | null
          last_published_at?: string | null
          pending_revision_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          active_revision_id?: string | null
          build_job_id?: string | null
          generation?: number
          id?: boolean
          last_error?: string | null
          last_published_at?: string | null
          pending_revision_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "food_publish_state_active_revision_id_fkey"
            columns: ["active_revision_id"]
            isOneToOne: false
            referencedRelation: "food_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "food_publish_state_pending_revision_id_fkey"
            columns: ["pending_revision_id"]
            isOneToOne: false
            referencedRelation: "food_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      food_revisions: {
        Row: {
          activated_at: string | null
          build_error: string | null
          build_job_id: string
          content: NonNullable<Json>
          content_sha256: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          request_key: string | null
          source_revision_id: string | null
          status: string
          venue_slug: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          build_error?: string | null
          build_job_id?: string
          content: NonNullable<Json>
          content_sha256?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          request_key?: string | null
          source_revision_id?: string | null
          status: string
          venue_slug?: string | null
        }
        Update: {
          activated_at?: string | null
          build_error?: string | null
          build_job_id?: string
          content?: NonNullable<Json>
          content_sha256?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          request_key?: string | null
          source_revision_id?: string | null
          status?: string
          venue_slug?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "food_revisions_source_revision_id_fkey"
            columns: ["source_revision_id"]
            isOneToOne: false
            referencedRelation: "food_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      food_venues: {
        Row: {
          created_at: string
          display_order: number
          id: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order: number
          id?: string
          slug: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          slug?: string
        }
        Relationships: []
      }
      operational_status: {
        Row: {
          created_at: string
          icon: string
          id: string
          is_active: boolean
          label: string
          language: string
          metric_key: string
          sort_order: number
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          is_active?: boolean
          label: string
          language?: string
          metric_key: string
          sort_order?: number
          updated_at?: string
          value: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          is_active?: boolean
          label?: string
          language?: string
          metric_key?: string
          sort_order?: number
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      seo_meta: {
        Row: {
          description: string | null
          id: string
          keywords: string | null
          og_image_url: string | null
          page_slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id?: string
          keywords?: string | null
          og_image_url?: string | null
          page_slug: string
          title: string
          updated_at?: string
        }
        Update: {
          description?: string | null
          id?: string
          keywords?: string | null
          og_image_url?: string | null
          page_slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_rebuild_state: {
        Row: {
          failed_attempts: number
          id: boolean
          last_error: string | null
          last_status: string | null
          last_triggered_at: string | null
          pending: boolean
          requested_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          failed_attempts?: number
          id?: boolean
          last_error?: string | null
          last_status?: string | null
          last_triggered_at?: string | null
          pending?: boolean
          requested_at?: string | null
          updated_at?: string
        }
        Update: {
          failed_attempts?: number
          id?: boolean
          last_error?: string | null
          last_status?: string | null
          last_triggered_at?: string | null
          pending?: boolean
          requested_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      trusted_devices: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          issued_method: string
          last_used_at: string | null
          revoked_at: string | null
          token_sha256: string
          ua_digest: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          issued_method: string
          last_used_at?: string | null
          revoked_at?: string | null
          token_sha256: string
          ua_digest?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          issued_method?: string
          last_used_at?: string | null
          revoked_at?: string | null
          token_sha256?: string
          ua_digest?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      weather_refresh_ticket: {
        Row: {
          created_at: string
          id: boolean
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: boolean
          token?: string
        }
        Update: {
          created_at?: string
          id?: boolean
          token?: string
        }
        Relationships: []
      }
      weather_snapshot: {
        Row: {
          error_count: number
          expires_at: string | null
          fetched_at: string | null
          kind: string
          last_error: string | null
          locked_at: string | null
          payload: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          error_count?: number
          expires_at?: string | null
          fetched_at?: string | null
          kind: string
          last_error?: string | null
          locked_at?: string | null
          payload?: Json | null
          updated_at?: string
        }
        Update: {
          error_count?: number
          expires_at?: string | null
          fetched_at?: string | null
          kind?: string
          last_error?: string | null
          locked_at?: string | null
          payload?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      webcam6_state: {
        Row: {
          approvals_total: number
          captured_at: string | null
          checks_total: number
          errors_total: number
          id: boolean
          last_checked_at: string | null
          last_error: string | null
          last_result: string | null
          last_scores: Json | null
          last_source_hash: string | null
          last_source_url: string | null
          locked_at: string | null
          previous_path: string | null
          published_at: string | null
          published_hash: string | null
          published_path: string | null
          refresh_token: string
          rejections_total: number
          time_source: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approvals_total?: number
          captured_at?: string | null
          checks_total?: number
          errors_total?: number
          id?: boolean
          last_checked_at?: string | null
          last_error?: string | null
          last_result?: string | null
          last_scores?: Json | null
          last_source_hash?: string | null
          last_source_url?: string | null
          locked_at?: string | null
          previous_path?: string | null
          published_at?: string | null
          published_hash?: string | null
          published_path?: string | null
          refresh_token?: string
          rejections_total?: number
          time_source?: string | null
          updated_at?: string
        }
        Update: {
          approvals_total?: number
          captured_at?: string | null
          checks_total?: number
          errors_total?: number
          id?: boolean
          last_checked_at?: string | null
          last_error?: string | null
          last_result?: string | null
          last_scores?: Json | null
          last_source_hash?: string | null
          last_source_url?: string | null
          locked_at?: string | null
          previous_path?: string | null
          published_at?: string | null
          published_hash?: string | null
          published_path?: string | null
          refresh_token?: string
          rejections_total?: number
          time_source?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      webcam7_state: {
        Row: {
          approvals_total: number
          current_captured_at: string | null
          current_hash: string | null
          current_key: string | null
          current_path: string | null
          current_time_source: string | null
          cursor_key: string | null
          done_keys: string[]
          errors_total: number
          id: boolean
          last_checked_at: string | null
          last_error: string | null
          last_result: string | null
          previous_path: string | null
          rejections_total: number
          retry: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approvals_total?: number
          current_captured_at?: string | null
          current_hash?: string | null
          current_key?: string | null
          current_path?: string | null
          current_time_source?: string | null
          cursor_key?: string | null
          done_keys?: string[]
          errors_total?: number
          id?: boolean
          last_checked_at?: string | null
          last_error?: string | null
          last_result?: string | null
          previous_path?: string | null
          rejections_total?: number
          retry?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          approvals_total?: number
          current_captured_at?: string | null
          current_hash?: string | null
          current_key?: string | null
          current_path?: string | null
          current_time_source?: string | null
          cursor_key?: string | null
          done_keys?: string[]
          errors_total?: number
          id?: boolean
          last_checked_at?: string | null
          last_error?: string | null
          last_result?: string | null
          previous_path?: string | null
          rejections_total?: number
          retry?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_manage_food: { Args: Record<PropertyKey, never>; Returns: boolean }
      complete_food_publish: {
        Args: {
          p_build_job_id: string
          p_content_sha256: string
          p_error: string
          p_revision_id: string
          p_success: boolean
        }
        Returns: boolean
      }
      discard_food_draft: {
        Args: { p_expected_version: number; p_venue_slug: string }
        Returns: boolean
      }
      editor_mfa_pepper: { Args: Record<PropertyKey, never>; Returns: string }
      event_submission_path_declared: {
        Args: { _path: string }
        Returns: boolean
      }
      food_menu_source_text: { Args: { value: Json }; Returns: Json }
      has_current_editor_mfa: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_editor: {
        Args: { _role: Database["public"]["Enums"]["app_role"] }
        Returns: boolean
      }
      issue_editor_email_code_for_delivery: {
        Args: { _session_id: string; _user_id: string }
        Returns: Json
      }
      recover_expired_food_publish: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      request_food_publish: {
        Args: {
          p_expected_version: number
          p_request_key: string
          p_venue_slug: string
        }
        Returns: {
          build_job_id: string
          revision_id: string
          status: string
        }[]
      }
      request_food_rollback: {
        Args: { p_request_key: string; p_source_revision_id: string }
        Returns: {
          build_job_id: string
          revision_id: string
          status: string
        }[]
      }
      save_food_draft: {
        Args: {
          p_base_revision_id: string
          p_content: Json
          p_expected_version: number
          p_venue_slug: string
        }
        Returns: {
          updated_at: string
          version: number
        }[]
      }
      verify_editor_email_code: { Args: { _code: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user" | "food_editor"
      event_submission_status: "pending" | "approved" | "rejected"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user", "food_editor"],
      event_submission_status: ["pending", "approved", "rejected"],
    },
  },
} as const
