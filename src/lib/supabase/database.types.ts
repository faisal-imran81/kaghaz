export type Json =
  string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      calendar_feeds: {
        Row: {
          created_at: string;
          token_hash: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          token_hash: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          token_hash?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      document_pages: {
        Row: {
          confidence: number | null;
          created_at: string;
          document_id: string;
          image_path: string | null;
          lines: NonNullable<Json>;
          method: Database["public"]["Enums"]["text_method"];
          page_number: number;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          confidence?: number | null;
          created_at?: string;
          document_id: string;
          image_path?: string | null;
          lines?: NonNullable<Json>;
          method: Database["public"]["Enums"]["text_method"];
          page_number: number;
          text: string;
          user_id?: string;
        };
        Update: {
          confidence?: number | null;
          created_at?: string;
          document_id?: string;
          image_path?: string | null;
          lines?: NonNullable<Json>;
          method?: Database["public"]["Enums"]["text_method"];
          page_number?: number;
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "document_pages_document_id_user_id_fkey";
            columns: ["document_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      documents: {
        Row: {
          bill_history: NonNullable<Json>;
          charges: NonNullable<Json>;
          created_at: string;
          detected_type: string | null;
          exams: NonNullable<Json>;
          fields_error: string | null;
          fields_started_at: string | null;
          id: string;
          kind: Database["public"]["Enums"]["document_kind"];
          meter: Json | null;
          mime_type: string | null;
          notes: NonNullable<Json>;
          original_filename: string | null;
          page_count: number | null;
          read_error: string | null;
          read_started_at: string | null;
          size_bytes: number | null;
          status: Database["public"]["Enums"]["document_status"];
          storage_path: string | null;
          title: string;
          title_from_values: boolean;
          units: Json | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bill_history?: NonNullable<Json>;
          charges?: NonNullable<Json>;
          created_at?: string;
          detected_type?: string | null;
          exams?: NonNullable<Json>;
          fields_error?: string | null;
          fields_started_at?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["document_kind"];
          meter?: Json | null;
          mime_type?: string | null;
          notes?: NonNullable<Json>;
          original_filename?: string | null;
          page_count?: number | null;
          read_error?: string | null;
          read_started_at?: string | null;
          size_bytes?: number | null;
          status?: Database["public"]["Enums"]["document_status"];
          storage_path?: string | null;
          title: string;
          title_from_values?: boolean;
          units?: Json | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          bill_history?: NonNullable<Json>;
          charges?: NonNullable<Json>;
          created_at?: string;
          detected_type?: string | null;
          exams?: NonNullable<Json>;
          fields_error?: string | null;
          fields_started_at?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["document_kind"];
          meter?: Json | null;
          mime_type?: string | null;
          notes?: NonNullable<Json>;
          original_filename?: string | null;
          page_count?: number | null;
          read_error?: string | null;
          read_started_at?: string | null;
          size_bytes?: number | null;
          status?: Database["public"]["Enums"]["document_status"];
          storage_path?: string | null;
          title?: string;
          title_from_values?: boolean;
          units?: Json | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      extracted_fields: {
        Row: {
          check_reason: string | null;
          confirmed_at: string | null;
          created_at: string;
          document_id: string;
          id: string;
          key: string;
          label: string;
          person_choice: string | null;
          person_value: string | null;
          source_line: number | null;
          source_page: number | null;
          source_text: string | null;
          status: Database["public"]["Enums"]["field_status"];
          updated_at: string;
          user_id: string;
          value: string | null;
        };
        ComputedFields: never;
        Insert: {
          check_reason?: string | null;
          confirmed_at?: string | null;
          created_at?: string;
          document_id: string;
          id?: string;
          key: string;
          label: string;
          person_choice?: string | null;
          person_value?: string | null;
          source_line?: number | null;
          source_page?: number | null;
          source_text?: string | null;
          status?: Database["public"]["Enums"]["field_status"];
          updated_at?: string;
          user_id?: string;
          value?: string | null;
        };
        Update: {
          check_reason?: string | null;
          confirmed_at?: string | null;
          created_at?: string;
          document_id?: string;
          id?: string;
          key?: string;
          label?: string;
          person_choice?: string | null;
          person_value?: string | null;
          source_line?: number | null;
          source_page?: number | null;
          source_text?: string | null;
          status?: Database["public"]["Enums"]["field_status"];
          updated_at?: string;
          user_id?: string;
          value?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "extracted_fields_document_id_user_id_fkey";
            columns: ["document_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      meter_checks: {
        Row: {
          created_at: string;
          document_id: string;
          id: string;
          read_on: string;
          reading: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          document_id: string;
          id?: string;
          read_on?: string;
          reading: number;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          document_id?: string;
          id?: string;
          read_on?: string;
          reading?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meter_checks_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id"];
          },
        ];
      };
      share_links: {
        Row: {
          created_at: string;
          token_hash: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          token_hash: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          token_hash?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          amount: number | null;
          created_at: string;
          document_id: string | null;
          done_at: string | null;
          due_on: string | null;
          exam_key: string | null;
          id: string;
          receipt_path: string | null;
          receipt_type: string | null;
          source: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount?: number | null;
          created_at?: string;
          document_id?: string | null;
          done_at?: string | null;
          due_on?: string | null;
          exam_key?: string | null;
          id?: string;
          receipt_path?: string | null;
          receipt_type?: string | null;
          source?: string;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number | null;
          created_at?: string;
          document_id?: string | null;
          done_at?: string | null;
          due_on?: string | null;
          exam_key?: string | null;
          id?: string;
          receipt_path?: string | null;
          receipt_type?: string | null;
          source?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_document_id_user_id_fkey";
            columns: ["document_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      attach_receipt: {
        Args: { file_type: string; path: string; target_task: string };
        Returns: string;
      };
      calendar_feed_events: {
        Args: { feed_token: string };
        Returns: {
          amount: number;
          amount_after: string;
          document_id: string;
          due_on: string;
          issuer: string;
          reference: string;
          task_id: string;
          title: string;
        }[];
      };
      claim_document_for_reading: { Args: { target_document: string }; Returns: boolean };
      decide_field: {
        Args: { choice: string; new_value?: string; target_field: string };
        Returns: Database["public"]["Enums"]["document_status"];
      };
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined };
      final_value: {
        Args: { field_key: string; target_document: string };
        Returns: string;
      };
      keep_found_fields: {
        Args: { shown_fields: string[]; target_document: string };
        Returns: Database["public"]["Enums"]["document_status"];
      };
      make_calendar_feed: { Args: Record<PropertyKey, never>; Returns: string };
      make_share_link: { Args: Record<PropertyKey, never>; Returns: string };
      mark_document_read_failed: {
        Args: { reason: string; target_document: string; ticket?: string };
        Returns: undefined;
      };
      name_document_from_values: {
        Args: { new_title: string; target_document: string };
        Returns: boolean;
      };
      record_meter_check: {
        Args: { reading: number; target_document: string };
        Returns: {
          created_at: string;
          document_id: string;
          id: string;
          read_on: string;
          reading: number;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "meter_checks";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      reference_key: { Args: { reference: string }; Returns: string };
      remove_receipt: { Args: { target_task: string }; Returns: string };
      same_bill_documents: {
        Args: { target_document: string };
        Returns: {
          created_at: string;
          has_task: boolean;
          id: string;
          title: string;
        }[];
      };
      save_document_fields: {
        Args: {
          bill_history?: Json;
          charges?: Json;
          document_type: string;
          exams?: Json;
          fields: Json;
          meter?: Json;
          notes?: Json;
          target_document: string;
          ticket: string;
          units?: Json;
        };
        Returns: boolean;
      };
      save_document_text: {
        Args: {
          pages: Json;
          target_document: string;
          ticket: string;
          total_pages: number;
        };
        Returns: string;
      };
      search_documents: {
        Args: { query: string };
        Returns: {
          document_id: string;
          field_key: string;
          matched_in: string;
          page_number: number;
          snippet: string;
        }[];
      };
      shared_tasks: {
        Args: { share_token: string };
        Returns: {
          amount: number;
          amount_after: string;
          document_title: string;
          document_type: string;
          done_at: string;
          due_on: string;
          issuer: string;
          reference: string;
          source: string;
          task_id: string;
          title: string;
        }[];
      };
      sync_document_task: { Args: { target_document: string }; Returns: undefined };
      task_title: {
        Args: { document_title: string; document_type: string };
        Returns: string;
      };
      upload_refusal: { Args: Record<PropertyKey, never>; Returns: string };
      upload_space_full: { Args: Record<PropertyKey, never>; Returns: boolean };
    };
    Enums: {
      document_kind: "utility_bill" | "university_notice" | "other";
      document_status:
        "uploaded" | "reading" | "text_ready" | "needs_review" | "confirmed" | "failed";
      field_status: "verified" | "review" | "unknown";
      text_method: "text_layer" | "ocr";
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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      document_kind: ["utility_bill", "university_notice", "other"],
      document_status: [
        "uploaded",
        "reading",
        "text_ready",
        "needs_review",
        "confirmed",
        "failed",
      ],
      field_status: ["verified", "review", "unknown"],
      text_method: ["text_layer", "ocr"],
    },
  },
} as const;
