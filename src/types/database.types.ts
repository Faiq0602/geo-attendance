export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      attendance_logs: {
        Row: {
          check_in_at: string | null;
          check_in_latitude: number | null;
          check_in_longitude: number | null;
          check_in_photo_url: string | null;
          check_out_at: string | null;
          check_out_latitude: number | null;
          check_out_longitude: number | null;
          check_out_photo_url: string | null;
          created_at: string;
          date: string;
          id: string;
          notes: string | null;
          status: "present" | "late" | "absent" | null;
          user_id: string | null;
        };
        Insert: {
          check_in_at?: string | null;
          check_in_latitude?: number | null;
          check_in_longitude?: number | null;
          check_in_photo_url?: string | null;
          check_out_at?: string | null;
          check_out_latitude?: number | null;
          check_out_longitude?: number | null;
          check_out_photo_url?: string | null;
          created_at?: string;
          date?: string;
          id?: string;
          notes?: string | null;
          status?: "present" | "late" | "absent" | null;
          user_id?: string | null;
        };
        Update: {
          check_in_at?: string | null;
          check_in_latitude?: number | null;
          check_in_longitude?: number | null;
          check_in_photo_url?: string | null;
          check_out_at?: string | null;
          check_out_latitude?: number | null;
          check_out_longitude?: number | null;
          check_out_photo_url?: string | null;
          created_at?: string;
          date?: string;
          id?: string;
          notes?: string | null;
          status?: "present" | "late" | "absent" | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      office_config: {
        Row: {
          created_at: string;
          id: string;
          label: string;
          latitude: number;
          longitude: number;
          radius_meters: number;
        };
        Insert: {
          created_at?: string;
          id?: string;
          label: string;
          latitude: number;
          longitude: number;
          radius_meters?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          label?: string;
          latitude?: number;
          longitude?: number;
          radius_meters?: number;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          role: "employee" | "admin";
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          email: string;
          full_name: string;
          id: string;
          role?: "employee" | "admin";
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          role?: "employee" | "admin";
        };
        Relationships: [
          {
            foreignKeyName: "profiles_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
