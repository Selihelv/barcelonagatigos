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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      cat_notes: {
        Row: {
          body: string | null
          cat_id: string
          colony_id: string
          created_at: string
          created_by: string | null
          id: string
          photo_url: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          cat_id: string
          colony_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          photo_url?: string | null
        }
        Update: {
          body?: string | null
          cat_id?: string
          colony_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          photo_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cat_notes_cat_id_fkey"
            columns: ["cat_id"]
            isOneToOne: false
            referencedRelation: "colony_cats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cat_notes_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cat_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cat_treatments: {
        Row: {
          cat_id: string
          colony_id: string
          created_at: string
          created_by: string | null
          description: string
          end_date: string | null
          id: string
          start_date: string
        }
        ComputedFields: never
        Insert: {
          cat_id: string
          colony_id: string
          created_at?: string
          created_by?: string | null
          description: string
          end_date?: string | null
          id?: string
          start_date?: string
        }
        Update: {
          cat_id?: string
          colony_id?: string
          created_at?: string
          created_by?: string | null
          description?: string
          end_date?: string | null
          id?: string
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "cat_treatments_cat_id_fkey"
            columns: ["cat_id"]
            isOneToOne: false
            referencedRelation: "colony_cats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cat_treatments_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cat_treatments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      colonies: {
        Row: {
          active: boolean
          address: string | null
          cat_count: number | null
          created_at: string
          description: string | null
          enabled_tabs: string[]
          guide: string | null
          id: string
          name: string
          welcome_message: string | null
          whatsapp_group: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          cat_count?: number | null
          created_at?: string
          description?: string | null
          enabled_tabs?: string[]
          guide?: string | null
          id?: string
          name: string
          welcome_message?: string | null
          whatsapp_group?: string | null
        }
        Update: {
          active?: boolean
          address?: string | null
          cat_count?: number | null
          created_at?: string
          description?: string | null
          enabled_tabs?: string[]
          guide?: string | null
          id?: string
          name?: string
          welcome_message?: string | null
          whatsapp_group?: string | null
        }
        Relationships: []
      }
      colony_alerts: {
        Row: {
          colony_id: string
          created_at: string
          created_by: string | null
          id: string
          message: string
          resolved_at: string | null
          resolved_by: string | null
        }
        ComputedFields: never
        Insert: {
          colony_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          message: string
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Update: {
          colony_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          message?: string
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "colony_alerts_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colony_alerts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colony_alerts_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      colony_cats: {
        Row: {
          capture_date: string | null
          cer_enabled: boolean
          clinic: string | null
          colony_id: string
          color_pattern: string | null
          created_at: string
          death_cause: string | null
          death_date: string | null
          ear_mark: string
          gender: string
          id: string
          name: string
          notes: string | null
          photo_url: string | null
          release_date: string | null
          status: string
          sterilized: boolean
          sterilized_date: string | null
        }
        ComputedFields: never
        Insert: {
          capture_date?: string | null
          cer_enabled?: boolean
          clinic?: string | null
          colony_id: string
          color_pattern?: string | null
          created_at?: string
          death_cause?: string | null
          death_date?: string | null
          ear_mark?: string
          gender?: string
          id?: string
          name: string
          notes?: string | null
          photo_url?: string | null
          release_date?: string | null
          status?: string
          sterilized?: boolean
          sterilized_date?: string | null
        }
        Update: {
          capture_date?: string | null
          cer_enabled?: boolean
          clinic?: string | null
          colony_id?: string
          color_pattern?: string | null
          created_at?: string
          death_cause?: string | null
          death_date?: string | null
          ear_mark?: string
          gender?: string
          id?: string
          name?: string
          notes?: string | null
          photo_url?: string | null
          release_date?: string | null
          status?: string
          sterilized?: boolean
          sterilized_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "colony_cats_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
        ]
      }
      colony_inventory: {
        Row: {
          category: string
          colony_id: string
          created_at: string
          id: string
          min_quantity: number
          name: string
          notes: string | null
          quantity: number
          restock_ordered: boolean
          restock_ordered_at: string | null
          restock_ordered_by: string | null
          unit: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          colony_id: string
          created_at?: string
          id?: string
          min_quantity?: number
          name: string
          notes?: string | null
          quantity?: number
          restock_ordered?: boolean
          restock_ordered_at?: string | null
          restock_ordered_by?: string | null
          unit?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string
          colony_id?: string
          created_at?: string
          id?: string
          min_quantity?: number
          name?: string
          notes?: string | null
          quantity?: number
          restock_ordered?: boolean
          restock_ordered_at?: string | null
          restock_ordered_by?: string | null
          unit?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "colony_inventory_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colony_inventory_restock_ordered_by_fkey"
            columns: ["restock_ordered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colony_inventory_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      colony_notes: {
        Row: {
          author_id: string | null
          body: string
          colony_id: string
          created_at: string
          expires_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          colony_id: string
          created_at?: string
          expires_at?: string
          id?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          colony_id?: string
          created_at?: string
          expires_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "colony_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colony_notes_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
        ]
      }
      colony_photos: {
        Row: {
          caption: string | null
          colony_id: string
          created_at: string
          created_by: string | null
          id: string
          photo_url: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          colony_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          photo_url: string
        }
        Update: {
          caption?: string | null
          colony_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          photo_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "colony_photos_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colony_photos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      colony_supplies: {
        Row: {
          colony_id: string
          item: string
          level: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          colony_id: string
          item: string
          level?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          colony_id?: string
          item?: string
          level?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "colony_supplies_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colony_supplies_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_tasks: {
        Row: {
          colony_id: string
          completed: boolean
          completed_at: string | null
          completed_by: string | null
          date: string
          id: string
          skipped: boolean
          task_id: string
        }
        ComputedFields: never
        Insert: {
          colony_id: string
          completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          date: string
          id?: string
          skipped?: boolean
          task_id: string
        }
        Update: {
          colony_id?: string
          completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          date?: string
          id?: string
          skipped?: boolean
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_tasks_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_tasks_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_tasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      incidents: {
        Row: {
          assigned_to: string | null
          category: Database["public"]["Enums"]["incident_category"]
          colony_id: string
          created_at: string
          description: string | null
          id: string
          photo_url: string | null
          priority: Database["public"]["Enums"]["incident_priority"]
          reported_by: string | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["incident_status"]
          title: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          category?: Database["public"]["Enums"]["incident_category"]
          colony_id: string
          created_at?: string
          description?: string | null
          id?: string
          photo_url?: string | null
          priority?: Database["public"]["Enums"]["incident_priority"]
          reported_by?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["incident_status"]
          title: string
        }
        Update: {
          assigned_to?: string | null
          category?: Database["public"]["Enums"]["incident_category"]
          colony_id?: string
          created_at?: string
          description?: string | null
          id?: string
          photo_url?: string | null
          priority?: Database["public"]["Enums"]["incident_priority"]
          reported_by?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["incident_status"]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "incidents_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          colony_id: string | null
          created_at: string
          id: string
          read_at: string | null
          shift_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          colony_id?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          shift_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          colony_id?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          shift_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          bio: string | null
          created_at: string
          deleted_at: string | null
          email: string | null
          id: string
          name: string
          pending_access: boolean
          phone: string | null
          removed: boolean
          shift_weekday: number | null
          usual_shift: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bio?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          id: string
          name?: string
          pending_access?: boolean
          phone?: string | null
          removed?: boolean
          shift_weekday?: number | null
          usual_shift?: string | null
        }
        Update: {
          active?: boolean
          bio?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          id?: string
          name?: string
          pending_access?: boolean
          phone?: string | null
          removed?: boolean
          shift_weekday?: number | null
          usual_shift?: string | null
        }
        Relationships: []
      }
      shift_changes: {
        Row: {
          action: string
          changed_at: string
          changed_by: string | null
          colony_id: string
          id: string
          original_volunteer_id: string | null
          replacement_volunteer_id: string | null
          shift_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_at?: string
          changed_by?: string | null
          colony_id: string
          id?: string
          original_volunteer_id?: string | null
          replacement_volunteer_id?: string | null
          shift_id: string
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string | null
          colony_id?: string
          id?: string
          original_volunteer_id?: string | null
          replacement_volunteer_id?: string | null
          shift_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_changes_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_changes_original_volunteer_id_fkey"
            columns: ["original_volunteer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_changes_replacement_volunteer_id_fkey"
            columns: ["replacement_volunteer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_changes_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      shifts: {
        Row: {
          arrived_at: string | null
          colony_id: string
          completed_at: string | null
          created_at: string
          date: string
          end_time: string
          id: string
          original_volunteer_id: string | null
          replacement_volunteer_id: string | null
          start_time: string
          status: Database["public"]["Enums"]["shift_status"]
          volunteer_id: string | null
        }
        ComputedFields: never
        Insert: {
          arrived_at?: string | null
          colony_id: string
          completed_at?: string | null
          created_at?: string
          date: string
          end_time?: string
          id?: string
          original_volunteer_id?: string | null
          replacement_volunteer_id?: string | null
          start_time?: string
          status?: Database["public"]["Enums"]["shift_status"]
          volunteer_id?: string | null
        }
        Update: {
          arrived_at?: string | null
          colony_id?: string
          completed_at?: string | null
          created_at?: string
          date?: string
          end_time?: string
          id?: string
          original_volunteer_id?: string | null
          replacement_volunteer_id?: string | null
          start_time?: string
          status?: Database["public"]["Enums"]["shift_status"]
          volunteer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shifts_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_original_volunteer_id_fkey"
            columns: ["original_volunteer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_replacement_volunteer_id_fkey"
            columns: ["replacement_volunteer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_volunteer_id_fkey"
            columns: ["volunteer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          active: boolean
          colony_id: string
          created_at: string
          description: string | null
          frequency: string
          id: string
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          colony_id: string
          created_at?: string
          description?: string | null
          frequency?: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          colony_id?: string
          created_at?: string
          description?: string | null
          frequency?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "tasks_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
        ]
      }
      treatment_doses: {
        Row: {
          colony_id: string
          date: string
          given_at: string
          given_by: string | null
          id: string
          skipped: boolean
          treatment_id: string
        }
        ComputedFields: never
        Insert: {
          colony_id: string
          date?: string
          given_at?: string
          given_by?: string | null
          id?: string
          skipped?: boolean
          treatment_id: string
        }
        Update: {
          colony_id?: string
          date?: string
          given_at?: string
          given_by?: string | null
          id?: string
          skipped?: boolean
          treatment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "treatment_doses_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_doses_given_by_fkey"
            columns: ["given_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_doses_treatment_id_fkey"
            columns: ["treatment_id"]
            isOneToOne: false
            referencedRelation: "cat_treatments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_colonies: {
        Row: {
          colony_id: string
          shift_weekday: number | null
          shift_weekdays: number[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          colony_id: string
          shift_weekday?: number | null
          shift_weekdays?: number[]
          user_id: string
        }
        Update: {
          colony_id?: string
          shift_weekday?: number | null
          shift_weekdays?: number[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_colonies_colony_id_fkey"
            columns: ["colony_id"]
            isOneToOne: false
            referencedRelation: "colonies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_colonies_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adjust_inventory_quantity: {
        Args: { _delta: number; _item_id: string }
        Returns: number
      }
      cancel_arrival: { Args: { _shift_id: string }; Returns: undefined }
      claim_day: {
        Args: { _colony_id: string; _date: string }
        Returns: string
      }
      cover_shift: { Args: { _shift_id: string }; Returns: undefined }
      ensure_recurring_shifts: { Args: { _colony_id: string }; Returns: number }
      finish_visit: {
        Args: { _reopen?: boolean; _shift_id: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_manager: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_member: { Args: { _colony_id: string }; Returns: boolean }
      is_on_shift_today: { Args: { _colony_id: string }; Returns: boolean }
      keep_my_shift: { Args: { _shift_id: string }; Returns: undefined }
      list_coordinators: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
          phone: string
        }[]
      }
      mark_arrived: { Args: { _shift_id: string }; Returns: undefined }
      request_replacement: { Args: { _shift_id: string }; Returns: undefined }
      set_my_shift_weekday: {
        Args: { _colony_id: string; _weekday: number }
        Returns: undefined
      }
      shares_colony: { Args: { _other: string }; Returns: boolean }
      uncover_shift: { Args: { _shift_id: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "volunteer" | "coordinator"
      incident_category:
        | "sick_injured"
        | "food_water"
        | "infrastructure"
        | "material"
        | "behavior"
        | "other"
      incident_priority: "normal" | "important" | "urgent"
      incident_status: "pending" | "in_review" | "resolved"
      shift_status: "scheduled" | "needs_replacement" | "covered" | "cancelled"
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
      app_role: ["admin", "volunteer", "coordinator"],
      incident_category: [
        "sick_injured",
        "food_water",
        "infrastructure",
        "material",
        "behavior",
        "other",
      ],
      incident_priority: ["normal", "important", "urgent"],
      incident_status: ["pending", "in_review", "resolved"],
      shift_status: ["scheduled", "needs_replacement", "covered", "cancelled"],
    },
  },
} as const
