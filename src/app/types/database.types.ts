export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  fx: {
    Tables: {
      alerts: {
        Row: {
          id: string;
          user_id: string;
          base: string;
          quote: string;
          target: number;
          is_above: boolean;
          hit_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          base: string;
          quote: string;
          target: number;
          is_above: boolean;
          hit_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          base?: string;
          quote?: string;
          target?: number;
          is_above?: boolean;
          hit_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      conversions: {
        Row: {
          id: string;
          user_id: string;
          base: string;
          quote: string;
          amount: number;
          rate: number;
          at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          base: string;
          quote: string;
          amount: number;
          rate: number;
          at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          base?: string;
          quote?: string;
          amount?: number;
          rate?: number;
          at?: string;
        };
        Relationships: [];
      };
      greeted: {
        Row: {
          user_id: string;
        };
        Insert: {
          user_id: string;
        };
        Update: {
          user_id?: string;
        };
        Relationships: [];
      };
      pins: {
        Row: {
          user_id: string;
          base: string;
          quote: string;
          created_at: string;
        };
        Insert: {
          user_id?: string;
          base: string;
          quote: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          base?: string;
          quote?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      start: {
        Args: { p_rates: Json };
        Returns: undefined;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
