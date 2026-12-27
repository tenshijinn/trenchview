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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      agent_api_keys: {
        Row: {
          created_at: string
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      alert_deliveries: {
        Row: {
          alert_id: string | null
          channel: string
          created_at: string
          detail: string | null
          id: string
          message: string
          ok: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_id?: string | null
          channel: string
          created_at?: string
          detail?: string | null
          id?: string
          message: string
          ok?: boolean
          user_id: string
        }
        Update: {
          alert_id?: string | null
          channel?: string
          created_at?: string
          detail?: string | null
          id?: string
          message?: string
          ok?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alert_deliveries_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      alert_signals: {
        Row: {
          alert_id: string | null
          created_at: string
          id: string
          payload: NonNullable<Json>
          signal: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_id?: string | null
          created_at?: string
          id?: string
          payload: NonNullable<Json>
          signal: string
          user_id: string
        }
        Update: {
          alert_id?: string | null
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          signal?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alert_signals_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      alert_webhooks: {
        Row: {
          created_at: string
          has_secret: boolean | null
          secret: string | null
          updated_at: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          has_secret?: never
          secret?: string | null
          updated_at?: string
          url: string
          user_id: string
        }
        Update: {
          created_at?: string
          has_secret?: never
          secret?: string | null
          updated_at?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      alerts: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          enabled: boolean
          id: string
          kind: string
          last_fired_at: string | null
          last_state: string | null
          notify_email: boolean
          notify_email_address: string | null
          notify_telegram: boolean
          notify_webhook: boolean
          symbol_a: string
          symbol_b: string
          timeframe: string
          token_a: string
          token_b: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          kind: string
          last_fired_at?: string | null
          last_state?: string | null
          notify_email?: boolean
          notify_email_address?: string | null
          notify_telegram?: boolean
          notify_webhook?: boolean
          symbol_a?: string
          symbol_b?: string
          timeframe?: string
          token_a: string
          token_b: string
          user_id: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          kind?: string
          last_fired_at?: string | null
          last_state?: string | null
          notify_email?: boolean
          notify_email_address?: string | null
          notify_telegram?: boolean
          notify_webhook?: boolean
          symbol_a?: string
          symbol_b?: string
          timeframe?: string
          token_a?: string
          token_b?: string
          user_id?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          created_at: string
          event: string
          host: string
          id: number
          internal: boolean
          path: string
          props: NonNullable<Json>
          referrer_host: string
          session_id: string
          user_id: string | null
          utm_campaign: string
          utm_medium: string
          utm_source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          host?: string
          id?: never
          internal?: boolean
          path?: string
          props?: NonNullable<Json>
          referrer_host?: string
          session_id: string
          user_id?: string | null
          utm_campaign?: string
          utm_medium?: string
          utm_source?: string
        }
        Update: {
          created_at?: string
          event?: string
          host?: string
          id?: never
          internal?: boolean
          path?: string
          props?: NonNullable<Json>
          referrer_host?: string
          session_id?: string
          user_id?: string | null
          utm_campaign?: string
          utm_medium?: string
          utm_source?: string
        }
        Relationships: []
      }
      api_usage_daily: {
        Row: {
          day: string
          errors: number
          item: string
          provider: string
          rate_limited: number
          requests: number
        }
        ComputedFields: never
        Insert: {
          day: string
          errors?: number
          item: string
          provider: string
          rate_limited?: number
          requests?: number
        }
        Update: {
          day?: string
          errors?: number
          item?: string
          provider?: string
          rate_limited?: number
          requests?: number
        }
        Relationships: []
      }
      app_user_connections: {
        Row: {
          connection_key_ciphertext: string
          connector_id: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connection_key_ciphertext: string
          connector_id: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connection_key_ciphertext?: string
          connector_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bi_notion_rows: {
        Row: {
          db: string
          hash: string
          page_id: string
          row_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          db: string
          hash: string
          page_id: string
          row_key: string
          updated_at?: string
        }
        Update: {
          db?: string
          hash?: string
          page_id?: string
          row_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      bi_sync_runs: {
        Row: {
          detail: string | null
          finished_at: string | null
          id: number
          ok: boolean
          pending: number
          started_at: string
          written: number
        }
        ComputedFields: never
        Insert: {
          detail?: string | null
          finished_at?: string | null
          id?: never
          ok?: boolean
          pending?: number
          started_at?: string
          written?: number
        }
        Update: {
          detail?: string | null
          finished_at?: string | null
          id?: never
          ok?: boolean
          pending?: number
          started_at?: string
          written?: number
        }
        Relationships: []
      }
      bi_sync_state: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      call_follows: {
        Row: {
          author_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          author_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chart_calls: {
        Row: {
          author_handle: string
          author_id: string
          backing_b: boolean
          created_at: string
          id: string
          posted_at: string
          price_sample_at: string | null
          ratio_at_call: number | null
          symbol_a: string
          symbol_b: string
          text: string
          token_a: string
          token_b: string
          tweet_id: string
          tweet_url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_handle: string
          author_id: string
          backing_b?: boolean
          created_at?: string
          id?: string
          posted_at: string
          price_sample_at?: string | null
          ratio_at_call?: number | null
          symbol_a: string
          symbol_b: string
          text: string
          token_a: string
          token_b: string
          tweet_id: string
          tweet_url: string
          user_id: string
        }
        Update: {
          author_handle?: string
          author_id?: string
          backing_b?: boolean
          created_at?: string
          id?: string
          posted_at?: string
          price_sample_at?: string | null
          ratio_at_call?: number | null
          symbol_a?: string
          symbol_b?: string
          text?: string
          token_a?: string
          token_b?: string
          tweet_id?: string
          tweet_url?: string
          user_id?: string
        }
        Relationships: []
      }
      comp_invites: {
        Row: {
          access_until: string
          created_at: string
          email: string
        }
        ComputedFields: never
        Insert: {
          access_until: string
          created_at?: string
          email: string
        }
        Update: {
          access_until?: string
          created_at?: string
          email?: string
        }
        Relationships: []
      }
      job_runs: {
        Row: {
          checked: number
          created_at: string
          fired: number
          id: string
          job: string
        }
        ComputedFields: never
        Insert: {
          checked?: number
          created_at?: string
          fired?: number
          id?: string
          job: string
        }
        Update: {
          checked?: number
          created_at?: string
          fired?: number
          id?: string
          job?: string
        }
        Relationships: []
      }
      market_series: {
        Row: {
          days: string
          points: NonNullable<Json>
          token_id: string
          updated_at: string
          volumes: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          days: string
          points: NonNullable<Json>
          token_id: string
          updated_at?: string
          volumes?: NonNullable<Json>
        }
        Update: {
          days?: string
          points?: NonNullable<Json>
          token_id?: string
          updated_at?: string
          volumes?: NonNullable<Json>
        }
        Relationships: []
      }
      market_tokens: {
        Row: {
          chg_24h: number | null
          id: string
          image: string
          market_cap: number | null
          name: string
          price: number | null
          rank: number | null
          symbol: string
          total_volume: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chg_24h?: number | null
          id: string
          image?: string
          market_cap?: number | null
          name: string
          price?: number | null
          rank?: number | null
          symbol: string
          total_volume?: number | null
          updated_at?: string
        }
        Update: {
          chg_24h?: number | null
          id?: string
          image?: string
          market_cap?: number | null
          name?: string
          price?: number | null
          rank?: number | null
          symbol?: string
          total_volume?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      payment_events: {
        Row: {
          created_at: string
          environment: string
          id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          environment: string
          id: string
          type: string
        }
        Update: {
          created_at?: string
          environment?: string
          id?: string
          type?: string
        }
        Relationships: []
      }
      runner_positions: {
        Row: {
          alert_id: string
          blocked_key: string | null
          current_id: string
          current_symbol: string
          entry_time: number | null
          exit_reason: string | null
          last_checked_time: number | null
          last_outcome: string | null
          last_signal_id: string | null
          last_transaction: string | null
          lease_token: string | null
          lease_until: string | null
          pending: Json | null
          reference_id: string | null
          reference_symbol: string | null
          stop_ratio: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_id: string
          blocked_key?: string | null
          current_id: string
          current_symbol: string
          entry_time?: number | null
          exit_reason?: string | null
          last_checked_time?: number | null
          last_outcome?: string | null
          last_signal_id?: string | null
          last_transaction?: string | null
          lease_token?: string | null
          lease_until?: string | null
          pending?: Json | null
          reference_id?: string | null
          reference_symbol?: string | null
          stop_ratio?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          alert_id?: string
          blocked_key?: string | null
          current_id?: string
          current_symbol?: string
          entry_time?: number | null
          exit_reason?: string | null
          last_checked_time?: number | null
          last_outcome?: string | null
          last_signal_id?: string | null
          last_transaction?: string | null
          lease_token?: string | null
          lease_until?: string | null
          pending?: Json | null
          reference_id?: string | null
          reference_symbol?: string | null
          stop_ratio?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "runner_positions_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: true
            referencedRelation: "alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_post_preparations: {
        Row: {
          envelope: string
          post_date: string
          prepared_at: string
          slot: string
        }
        ComputedFields: never
        Insert: {
          envelope: string
          post_date: string
          prepared_at?: string
          slot: string
        }
        Update: {
          envelope?: string
          post_date?: string
          prepared_at?: string
          slot?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          current_period_end: string
          environment: string
          id: string
          provider_customer_id: string | null
          provider_subscription_id: string | null
          solana_signature: string | null
          source: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end: string
          environment?: string
          id?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          solana_signature?: string | null
          source: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string
          environment?: string
          id?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          solana_signature?: string | null
          source?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      telegram_links: {
        Row: {
          chat_id: string | null
          code: string
          created_at: string
          linked_at: string | null
          muted: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id?: string | null
          code: string
          created_at?: string
          linked_at?: string | null
          muted?: boolean
          user_id: string
        }
        Update: {
          chat_id?: string | null
          code?: string
          created_at?: string
          linked_at?: string | null
          muted?: boolean
          user_id?: string
        }
        Relationships: []
      }
      tracked_wallets: {
        Row: {
          address: string
          created_at: string
          hidden: boolean
          id: string
          label: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          hidden?: boolean
          id?: string
          label: string
          user_id?: string
        }
        Update: {
          address?: string
          created_at?: string
          hidden?: boolean
          id?: string
          label?: string
          user_id?: string
        }
        Relationships: []
      }
      watchlist: {
        Row: {
          created_at: string
          id: string
          symbol_a: string
          symbol_b: string
          token_a: string
          token_b: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          symbol_a?: string
          symbol_b?: string
          token_a: string
          token_b: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          symbol_a?: string
          symbol_b?: string
          token_a?: string
          token_b?: string
          user_id?: string
        }
        Relationships: []
      }
      x_oauth_requests: {
        Row: {
          expires_at: string
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at?: string
          state?: string
          user_id: string
        }
        Update: {
          expires_at?: string
          state?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      agent_key_create_alert: {
        Args: {
          _config: Json
          _key: string
          _kind: string
          _notify_email: boolean
          _notify_telegram: boolean
          _symbol_a: string
          _symbol_b: string
          _timeframe: string
          _token_a: string
          _token_b: string
        }
        Returns: string
      }
      agent_key_create_alert_v2: {
        Args: {
          _config: Json
          _key: string
          _kind: string
          _notify_email: boolean
          _notify_telegram: boolean
          _notify_webhook: boolean
          _symbol_a: string
          _symbol_b: string
          _timeframe: string
          _token_a: string
          _token_b: string
        }
        Returns: string
      }
      agent_key_delete_alert: {
        Args: { _id: string; _key: string }
        Returns: boolean
      }
      agent_key_delete_webhook: { Args: { _key: string }; Returns: boolean }
      agent_key_get_webhook: {
        Args: { _key: string }
        Returns: {
          has_secret: boolean
          updated_at: string
          url: string
        }[]
      }
      agent_key_list_alerts: {
        Args: { _key: string }
        Returns: {
          config: NonNullable<Json>
          created_at: string
          enabled: boolean
          id: string
          kind: string
          last_fired_at: string | null
          last_state: string | null
          notify_email: boolean
          notify_email_address: string | null
          notify_telegram: boolean
          notify_webhook: boolean
          symbol_a: string
          symbol_b: string
          timeframe: string
          token_a: string
          token_b: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "alerts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      agent_key_list_signals: {
        Args: { _key: string; _limit: number; _since: string }
        Returns: {
          alert_id: string | null
          created_at: string
          id: string
          payload: NonNullable<Json>
          signal: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "alert_signals"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      agent_key_owner: { Args: { _key: string }; Returns: string }
      agent_key_runner_ack_v1: {
        Args: {
          _alert: string
          _key: string
          _outcome: string
          _signal: string
          _transaction?: string
        }
        Returns: Json
      }
      agent_key_runner_status_v1: {
        Args: { _alert: string; _key: string }
        Returns: Json
      }
      agent_key_set_webhook: {
        Args: {
          _keep_secret: boolean
          _key: string
          _secret: string
          _url: string
        }
        Returns: boolean
      }
      agent_key_whoami: {
        Args: { _key: string }
        Returns: {
          email: string
          sub_period_end: string
          sub_source: string
          sub_status: string
          uid: string
        }[]
      }
      bi_snapshot: {
        Args: { _from: string; _internal_emails: string[]; _to: string }
        Returns: Json
      }
      bump_api_usage: {
        Args: {
          _errors: number
          _item: string
          _provider: string
          _rate_limited: number
          _requests: number
        }
        Returns: undefined
      }
      claim_comp_invite: {
        Args: { _email: string; _user_id: string }
        Returns: boolean
      }
      claim_runner_v1: {
        Args: { _alert: string; _lease: string }
        Returns: Json
      }
      has_active_subscription: { Args: { _user_id: string }; Returns: boolean }
      runner_ack_for_v1: {
        Args: {
          _alert: string
          _outcome: string
          _signal: string
          _transaction: string
          _uid: string
        }
        Returns: Json
      }
      runner_ack_v1: {
        Args: {
          _alert: string
          _outcome: string
          _signal: string
          _transaction?: string
        }
        Returns: Json
      }
      runner_status_for_v1: {
        Args: { _alert: string; _uid: string }
        Returns: Json
      }
      runner_status_v1: { Args: { _alert: string }; Returns: Json }
      stage_runner_v1: {
        Args: {
          _alert: string
          _blocked: string
          _lease: string
          _payload: Json
          _stop: number
        }
        Returns: boolean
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
    Enums: {},
  },
} as const
