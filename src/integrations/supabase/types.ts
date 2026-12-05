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
      assets: {
        Row: {
          asset_class: string
          code: string
          created_at: string
          decimals: number
          deposits_enabled: boolean
          is_active: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          asset_class: string
          code: string
          created_at?: string
          decimals?: number
          deposits_enabled?: boolean
          is_active?: boolean
          name: string
        }
        Update: {
          asset_class?: string
          code?: string
          created_at?: string
          decimals?: number
          deposits_enabled?: boolean
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity: string
          entity_id: string | null
          id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity: string
          entity_id?: string | null
          id?: never
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity?: string
          entity_id?: string | null
          id?: never
        }
        Relationships: []
      }
      bank_deposits: {
        Row: {
          amount: number
          bank_account_id: string
          created_at: string
          currency: string
          id: string
          ledger_transaction_id: string | null
          proof_path: string
          reference: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["request_status"]
          user_id: string
          verified_amount: number | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          bank_account_id: string
          created_at?: string
          currency: string
          id?: string
          ledger_transaction_id?: string | null
          proof_path: string
          reference: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          user_id: string
          verified_amount?: number | null
        }
        Update: {
          amount?: number
          bank_account_id?: string
          created_at?: string
          currency?: string
          id?: string
          ledger_transaction_id?: string | null
          proof_path?: string
          reference?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          user_id?: string
          verified_amount?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_deposits_bank_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: false
            referencedRelation: "company_bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_deposits_currency_fkey"
            columns: ["currency"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["code"]
          },
        ]
      }
      company_bank_accounts: {
        Row: {
          account_name: string
          account_number: string
          bank_name: string
          created_at: string
          currency: string
          id: string
          instructions: string | null
          is_active: boolean
          routing_code: string | null
          swift_code: string | null
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_number: string
          bank_name: string
          created_at?: string
          currency: string
          id?: string
          instructions?: string | null
          is_active?: boolean
          routing_code?: string | null
          swift_code?: string | null
        }
        Update: {
          account_name?: string
          account_number?: string
          bank_name?: string
          created_at?: string
          currency?: string
          id?: string
          instructions?: string | null
          is_active?: boolean
          routing_code?: string | null
          swift_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_bank_accounts_currency_fkey"
            columns: ["currency"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["code"]
          },
        ]
      }
      customer_bank_accounts: {
        Row: {
          account_name: string
          account_number: string
          bank_name: string
          country: string | null
          created_at: string
          id: string
          routing_code: string | null
          swift_code: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_number: string
          bank_name: string
          country?: string | null
          created_at?: string
          id?: string
          routing_code?: string | null
          swift_code?: string | null
          user_id: string
        }
        Update: {
          account_name?: string
          account_number?: string
          bank_name?: string
          country?: string | null
          created_at?: string
          id?: string
          routing_code?: string | null
          swift_code?: string | null
          user_id?: string
        }
        Relationships: []
      }
      deposit_addresses: {
        Row: {
          address: string
          asset_code: string
          created_at: string
          id: string
          is_active: boolean
          memo: string | null
          network: string
        }
        ComputedFields: never
        Insert: {
          address: string
          asset_code: string
          created_at?: string
          id?: string
          is_active?: boolean
          memo?: string | null
          network: string
        }
        Update: {
          address?: string
          asset_code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          memo?: string | null
          network?: string
        }
        Relationships: [
          {
            foreignKeyName: "deposit_addresses_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["code"]
          },
        ]
      }
      deposits: {
        Row: {
          address_id: string
          amount: number
          asset_code: string
          confirmations: number | null
          created_at: string
          id: string
          ledger_transaction_id: string | null
          network: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["request_status"]
          tx_hash: string
          user_id: string
          verified_amount: number | null
        }
        ComputedFields: never
        Insert: {
          address_id: string
          amount: number
          asset_code: string
          confirmations?: number | null
          created_at?: string
          id?: string
          ledger_transaction_id?: string | null
          network: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          tx_hash: string
          user_id: string
          verified_amount?: number | null
        }
        Update: {
          address_id?: string
          amount?: number
          asset_code?: string
          confirmations?: number | null
          created_at?: string
          id?: string
          ledger_transaction_id?: string | null
          network?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          tx_hash?: string
          user_id?: string
          verified_amount?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "deposits_address_id_fkey"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "deposit_addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposits_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["code"]
          },
        ]
      }
      investment_requests: {
        Row: {
          amount_usd: number
          asset_code: string
          created_at: string
          id: string
          note: string | null
          provider_reference: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          side: string
          status: Database["public"]["Enums"]["request_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          asset_code: string
          created_at?: string
          id?: string
          note?: string | null
          provider_reference?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          side: string
          status?: Database["public"]["Enums"]["request_status"]
          user_id: string
        }
        Update: {
          amount_usd?: number
          asset_code?: string
          created_at?: string
          id?: string
          note?: string | null
          provider_reference?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          side?: string
          status?: Database["public"]["Enums"]["request_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "investment_requests_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["code"]
          },
        ]
      }
      ledger_entries: {
        Row: {
          account: string
          asset_code: string
          created_at: string
          credit: number
          debit: number
          id: number
          transaction_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          account: string
          asset_code: string
          created_at?: string
          credit?: number
          debit?: number
          id?: never
          transaction_id: string
          user_id?: string | null
        }
        Update: {
          account?: string
          asset_code?: string
          created_at?: string
          credit?: number
          debit?: number
          id?: never
          transaction_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "ledger_entries_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "ledger_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_transactions: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          idempotency_key: string
          kind: string
          reference_id: string | null
          reference_type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          idempotency_key: string
          kind: string
          reference_id?: string | null
          reference_type?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          idempotency_key?: string
          kind?: string
          reference_id?: string | null
          reference_type?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_config: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string | null
          country: string | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          full_name: string | null
          id: string
          id_document_number: string | null
          id_document_type: string | null
          kyc_note: string | null
          kyc_reviewed_at: string | null
          kyc_reviewed_by: string | null
          kyc_status: Database["public"]["Enums"]["kyc_status"]
          kyc_submitted_at: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          id_document_number?: string | null
          id_document_type?: string | null
          kyc_note?: string | null
          kyc_reviewed_at?: string | null
          kyc_reviewed_by?: string | null
          kyc_status?: Database["public"]["Enums"]["kyc_status"]
          kyc_submitted_at?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          id_document_number?: string | null
          id_document_type?: string | null
          kyc_note?: string | null
          kyc_reviewed_at?: string | null
          kyc_reviewed_by?: string | null
          kyc_status?: Database["public"]["Enums"]["kyc_status"]
          kyc_submitted_at?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      retirement_accounts: {
        Row: {
          created_at: string
          unlock_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          unlock_date: string
          user_id: string
        }
        Update: {
          created_at?: string
          unlock_date?: string
          user_id?: string
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          created_at: string
          id: string
          message: string
          staff_reply: string | null
          status: string
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          staff_reply?: string | null
          status?: string
          subject: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          staff_reply?: string | null
          status?: string
          subject?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      watchlist: {
        Row: {
          asset_code: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          asset_code: string
          created_at?: string
          user_id: string
        }
        Update: {
          asset_code?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watchlist_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["code"]
          },
        ]
      }
      withdrawals: {
        Row: {
          amount: number
          asset_code: string
          bank_account_id: string | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          destination_address: string
          first_approved_at: string | null
          first_approver: string | null
          id: string
          idempotency_key: string
          network: string
          requires_dual_approval: boolean
          review_note: string | null
          second_approved_at: string | null
          second_approver: string | null
          status: Database["public"]["Enums"]["request_status"]
          tx_hash: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          asset_code: string
          bank_account_id?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          destination_address: string
          first_approved_at?: string | null
          first_approver?: string | null
          id?: string
          idempotency_key: string
          network: string
          requires_dual_approval?: boolean
          review_note?: string | null
          second_approved_at?: string | null
          second_approver?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          tx_hash?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          asset_code?: string
          bank_account_id?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          destination_address?: string
          first_approved_at?: string | null
          first_approver?: string | null
          id?: string
          idempotency_key?: string
          network?: string
          requires_dual_approval?: boolean
          review_note?: string | null
          second_approved_at?: string | null
          second_approver?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          tx_hash?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "withdrawals_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "withdrawals_bank_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: false
            referencedRelation: "customer_bank_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      account_balances: {
        Row: {
          asset_code: string | null
          available: number | null
          reserved: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ledger_entries_asset_code_fkey"
            columns: ["asset_code"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["code"]
          },
        ]
      }
    }
    Functions: {
      adjust_customer_balance: {
        Args: {
          _amount: number
          _asset: string
          _note: string
          _operation: string
          _request_key: string
          _user: string
        }
        Returns: string
      }
      cancel_withdrawal: { Args: { _id: string }; Returns: undefined }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_finance: { Args: { _user_id: string }; Returns: boolean }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      notify: {
        Args: { _body: string; _title: string; _user: string }
        Returns: undefined
      }
      open_retirement_account: {
        Args: { _unlock_date: string }
        Returns: undefined
      }
      post_transfer: {
        Args: {
          _amount: number
          _asset: string
          _from_account: string
          _from_user: string
          _idem: string
          _kind: string
          _ref: string
          _ref_type: string
          _to_account: string
          _to_user: string
        }
        Returns: string
      }
      reply_ticket: {
        Args: { _close: boolean; _id: string; _reply: string }
        Returns: undefined
      }
      request_bank_withdrawal: {
        Args: {
          _amount: number
          _asset: string
          _bank_account_id: string
          _idem: string
        }
        Returns: string
      }
      request_withdrawal: {
        Args: {
          _amount: number
          _asset: string
          _destination: string
          _idem: string
          _network: string
        }
        Returns: string
      }
      retirement_contribute: {
        Args: { _amount: number; _asset: string; _idem: string }
        Returns: string
      }
      retirement_withdraw: {
        Args: { _amount: number; _asset: string; _idem: string }
        Returns: string
      }
      review_bank_deposit: {
        Args: {
          _approve: boolean
          _id: string
          _note: string
          _verified_amount: number
        }
        Returns: undefined
      }
      review_deposit: {
        Args: {
          _approve: boolean
          _confirmations: number
          _id: string
          _note: string
          _verified_amount: number
        }
        Returns: undefined
      }
      review_investment_request: {
        Args: {
          _id: string
          _note: string
          _provider_ref: string
          _status: Database["public"]["Enums"]["request_status"]
        }
        Returns: undefined
      }
      review_kyc: {
        Args: { _approve: boolean; _note: string; _user: string }
        Returns: undefined
      }
      review_withdrawal: {
        Args: { _action: string; _id: string; _note: string; _tx_hash: string }
        Returns: undefined
      }
      set_asset_flags: {
        Args: { _active: boolean; _code: string; _deposits: boolean }
        Returns: undefined
      }
      set_config_value: {
        Args: { _key: string; _value: Json }
        Returns: undefined
      }
      set_user_role: {
        Args: {
          _grant: boolean
          _role: Database["public"]["Enums"]["app_role"]
          _user: string
        }
        Returns: undefined
      }
      submit_bank_deposit: {
        Args: {
          _amount: number
          _bank_account_id: string
          _proof_path: string
          _reference: string
        }
        Returns: string
      }
      submit_deposit: {
        Args: { _address_id: string; _amount: number; _tx_hash: string }
        Returns: string
      }
      submit_investment_request: {
        Args: { _amount: number; _asset: string; _note: string; _side: string }
        Returns: string
      }
      submit_kyc: { Args: Record<PropertyKey, never>; Returns: undefined }
      upsert_company_bank_account: {
        Args: {
          _active: boolean
          _bank: string
          _currency: string
          _id: string
          _instructions: string
          _name: string
          _number: string
          _routing: string
          _swift: string
        }
        Returns: string
      }
      upsert_deposit_address: {
        Args: {
          _active: boolean
          _address: string
          _asset: string
          _memo: string
          _network: string
        }
        Returns: string
      }
      write_audit: {
        Args: {
          _action: string
          _details: Json
          _entity: string
          _entity_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "customer" | "support" | "finance_admin" | "super_admin"
      kyc_status: "not_submitted" | "pending" | "approved" | "rejected"
      request_status:
        | "pending"
        | "approved"
        | "rejected"
        | "completed"
        | "cancelled"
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
      app_role: ["customer", "support", "finance_admin", "super_admin"],
      kyc_status: ["not_submitted", "pending", "approved", "rejected"],
      request_status: [
        "pending",
        "approved",
        "rejected",
        "completed",
        "cancelled",
      ],
    },
  },
} as const
