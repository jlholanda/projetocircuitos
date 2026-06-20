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
      obstacles: {
        Row: {
          address: string | null
          confirmations_no: number
          confirmations_yes: number
          created_at: string
          description: string | null
          id: string
          latitude: number | null
          longitude: number | null
          reporter_name: string | null
          status: string
          title: string
          type: string
        }
        Insert: {
          address?: string | null
          confirmations_no?: number
          confirmations_yes?: number
          created_at?: string
          description?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          reporter_name?: string | null
          status?: string
          title: string
          type: string
        }
        Update: {
          address?: string | null
          confirmations_no?: number
          confirmations_yes?: number
          created_at?: string
          description?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          reporter_name?: string | null
          status?: string
          title?: string
          type?: string
        }
        Relationships: []
      }
      vibration_readings: {
        Row: {
          id: string
          device_id: string
          latitude: number
          longitude: number
          accuracy: number | null
          jolt_score: number
          jolt_threshold: number
          accel_magnitude: number | null
          gyro_magnitude: number | null
          severity: string
          created_at: string
        }
        Insert: {
          id?: string
          device_id: string
          latitude: number
          longitude: number
          accuracy?: number | null
          jolt_score: number
          jolt_threshold: number
          accel_magnitude?: number | null
          gyro_magnitude?: number | null
          severity?: string
          created_at?: string
        }
        Update: {
          id?: string
          device_id?: string
          latitude?: number
          longitude?: number
          accuracy?: number | null
          jolt_score?: number
          jolt_threshold?: number
          accel_magnitude?: number | null
          gyro_magnitude?: number | null
          severity?: string
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      vote_obstacle: {
        Args: { _obstacle_id: string; _still_there: boolean }
        Returns: {
          address: string | null
          confirmations_no: number
          confirmations_yes: number
          created_at: string
          description: string | null
          id: string
          latitude: number | null
          longitude: number | null
          reporter_name: string | null
          status: string
          title: string
          type: string
        }
        SetofOptions: {
          from: "*"
          to: "obstacles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_delete_obstacle: {
        Args: { _id: string; _password: string }
        Returns: undefined
      }
      admin_delete_vibration: {
        Args: { _id: string; _password: string }
        Returns: undefined
      }
      admin_delete_vibrations_area: {
        Args: {
          _lat_min: number
          _lat_max: number
          _lng_min: number
          _lng_max: number
          _password: string
        }
        Returns: number
      }
      admin_delete_device_readings: {
        Args: { _device_id: string; _password: string }
        Returns: number
      }
      admin_clear_all_vibrations: {
        Args: { _password: string }
        Returns: number
      }
      admin_clear_pending_obstacles: {
        Args: { _password: string }
        Returns: number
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

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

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
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
