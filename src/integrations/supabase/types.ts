export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      google_connections: {
        Row: {
          created_at: string;
          google_email: string | null;
          refresh_token_ciphertext: string;
          scopes: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          google_email?: string | null;
          refresh_token_ciphertext: string;
          scopes?: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          google_email?: string | null;
          refresh_token_ciphertext?: string;
          scopes?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      google_form_links: {
        Row: {
          auto_sync: boolean;
          created_at: string;
          description: string;
          google_form_id: string;
          id: string;
          last_error: string | null;
          last_response_time: string | null;
          last_synced_at: string | null;
          pending_structure: Json | null;
          response_count: number;
          revision_id: string | null;
          structure: NonNullable<Json>;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auto_sync?: boolean;
          created_at?: string;
          description?: string;
          google_form_id: string;
          id?: string;
          last_error?: string | null;
          last_response_time?: string | null;
          last_synced_at?: string | null;
          pending_structure?: Json | null;
          response_count?: number;
          revision_id?: string | null;
          structure?: NonNullable<Json>;
          title?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          auto_sync?: boolean;
          created_at?: string;
          description?: string;
          google_form_id?: string;
          id?: string;
          last_error?: string | null;
          last_response_time?: string | null;
          last_synced_at?: string | null;
          pending_structure?: Json | null;
          response_count?: number;
          revision_id?: string | null;
          structure?: NonNullable<Json>;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      google_form_responses: {
        Row: {
          answers: NonNullable<Json>;
          created_time: string | null;
          google_form_id: string;
          google_response_id: string;
          id: string;
          imported_at: string;
          last_submitted_time: string | null;
          link_id: string;
          respondent_email: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answers?: NonNullable<Json>;
          created_time?: string | null;
          google_form_id: string;
          google_response_id: string;
          id?: string;
          imported_at?: string;
          last_submitted_time?: string | null;
          link_id: string;
          respondent_email?: string | null;
          user_id: string;
        };
        Update: {
          answers?: NonNullable<Json>;
          created_time?: string | null;
          google_form_id?: string;
          google_response_id?: string;
          id?: string;
          imported_at?: string;
          last_submitted_time?: string | null;
          link_id?: string;
          respondent_email?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "google_form_responses_link_id_fkey";
            columns: ["link_id"];
            isOneToOne: false;
            referencedRelation: "google_form_links";
            referencedColumns: ["id"];
          },
        ];
      };
      google_sync_runs: {
        Row: {
          finished_at: string | null;
          id: string;
          imported_count: number;
          link_id: string | null;
          message: string | null;
          started_at: string;
          status: string;
          trigger: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          finished_at?: string | null;
          id?: string;
          imported_count?: number;
          link_id?: string | null;
          message?: string | null;
          started_at?: string;
          status: string;
          trigger: string;
          user_id: string;
        };
        Update: {
          finished_at?: string | null;
          id?: string;
          imported_count?: number;
          link_id?: string | null;
          message?: string | null;
          started_at?: string;
          status?: string;
          trigger?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "google_sync_runs_link_id_fkey";
            columns: ["link_id"];
            isOneToOne: false;
            referencedRelation: "google_form_links";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
