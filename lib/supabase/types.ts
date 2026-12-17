
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "bookings": {
                  Row: {
                    "business_id": string,"conversation_id": string | null,"created_at": string,"customer_email": string | null,"customer_name": string,"customer_phone": string | null,"end_at": string,"google_event_id": string | null,"id": string,"idempotency_key": string,"notes": string | null,"reference_code": string,"service_id": string,"start_at": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"conversation_id"?: string | null,"created_at"?: string,"customer_email"?: string | null,"customer_name": string,"customer_phone"?: string | null,"end_at": string,"google_event_id"?: string | null,"id"?: string,"idempotency_key": string,"notes"?: string | null,"reference_code": string,"service_id": string,"start_at": string,"status"?: string
                  }
                  Update: {
                    "business_id"?: string,"conversation_id"?: string | null,"created_at"?: string,"customer_email"?: string | null,"customer_name"?: string,"customer_phone"?: string | null,"end_at"?: string,"google_event_id"?: string | null,"id"?: string,"idempotency_key"?: string,"notes"?: string | null,"reference_code"?: string,"service_id"?: string,"start_at"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    }
                  ]
                },"business_members": {
                  Row: {
                    "business_id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"role": string,"user_id": string
                  }
                  Update: {
                    "business_id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_members_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"businesses": {
                  Row: {
                    "assistant_name": string,"created_at": string,"google_calendar_id": string | null,"holidays": (string)[],"hours": NonNullable<Json>,"id": string,"max_advance_days": number,"min_notice_minutes": number,"name": string,"notify_email": string | null,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assistant_name"?: string,"created_at"?: string,"google_calendar_id"?: string | null,"holidays"?: (string)[],"hours"?: NonNullable<Json>,"id"?: string,"max_advance_days"?: number,"min_notice_minutes"?: number,"name": string,"notify_email"?: string | null,"timezone"?: string
                  }
                  Update: {
                    "assistant_name"?: string,"created_at"?: string,"google_calendar_id"?: string | null,"holidays"?: (string)[],"hours"?: NonNullable<Json>,"id"?: string,"max_advance_days"?: number,"min_notice_minutes"?: number,"name"?: string,"notify_email"?: string | null,"timezone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"conversations": {
                  Row: {
                    "assigned_to": string | null,"business_id": string,"created_at": string,"id": string,"last_message_at": string,"prompt_version": string | null,"session_id": string,"staff_last_read_at": string | null,"status": string,"summary": string | null,"verified_booking_ids": (string)[],"visitor_contact": string | null,"visitor_ip_hash": string | null,"visitor_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"business_id": string,"created_at"?: string,"id"?: string,"last_message_at"?: string,"prompt_version"?: string | null,"session_id": string,"staff_last_read_at"?: string | null,"status"?: string,"summary"?: string | null,"verified_booking_ids"?: (string)[],"visitor_contact"?: string | null,"visitor_ip_hash"?: string | null,"visitor_name"?: string | null
                  }
                  Update: {
                    "assigned_to"?: string | null,"business_id"?: string,"created_at"?: string,"id"?: string,"last_message_at"?: string,"prompt_version"?: string | null,"session_id"?: string,"staff_last_read_at"?: string | null,"status"?: string,"summary"?: string | null,"verified_booking_ids"?: (string)[],"visitor_contact"?: string | null,"visitor_ip_hash"?: string | null,"visitor_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"escalations": {
                  Row: {
                    "business_id": string,"conversation_id": string,"created_at": string,"id": string,"reason": string,"status": string,"summary": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"conversation_id": string,"created_at"?: string,"id"?: string,"reason": string,"status"?: string,"summary"?: string | null
                  }
                  Update: {
                    "business_id"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"reason"?: string,"status"?: string,"summary"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "escalations_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "escalations_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    }
                  ]
                },"knowledge_chunks": {
                  Row: {
                    "business_id": string,"content": string,"document_id": string,"embedding": string | null,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"content": string,"document_id": string,"embedding"?: string | null,"id"?: string
                  }
                  Update: {
                    "business_id"?: string,"content"?: string,"document_id"?: string,"embedding"?: string | null,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "knowledge_chunks_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "knowledge_chunks_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "knowledge_documents"
      referencedColumns: ["id"]
    }
                  ]
                },"knowledge_documents": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"source": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"source"?: string | null,"title": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"source"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "knowledge_documents_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"leads": {
                  Row: {
                    "business_id": string,"contact": string,"conversation_id": string | null,"created_at": string,"id": string,"message": string,"name": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"contact": string,"conversation_id"?: string | null,"created_at"?: string,"id"?: string,"message": string,"name": string,"status"?: string
                  }
                  Update: {
                    "business_id"?: string,"contact"?: string,"conversation_id"?: string | null,"created_at"?: string,"id"?: string,"message"?: string,"name"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leads_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "author_id": string | null,"content": NonNullable<Json>,"conversation_id": string,"created_at": string,"id": string,"role": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"content": NonNullable<Json>,"conversation_id": string,"created_at"?: string,"id"?: string,"role": string
                  }
                  Update: {
                    "author_id"?: string | null,"content"?: NonNullable<Json>,"conversation_id"?: string,"created_at"?: string,"id"?: string,"role"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    }
                  ]
                },"services": {
                  Row: {
                    "active": boolean,"buffer_minutes": number,"business_id": string,"description": string | null,"duration_minutes": number,"id": string,"name": string,"price_text": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"buffer_minutes"?: number,"business_id": string,"description"?: string | null,"duration_minutes": number,"id"?: string,"name": string,"price_text"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"buffer_minutes"?: number,"business_id"?: string,"description"?: string | null,"duration_minutes"?: number,"id"?: string,"name"?: string,"price_text"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "services_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "is_member":
{ Args: { "b": string }; Returns: boolean
                           },
"match_chunks":
{ Args: { "p_business_id": string,"p_embedding": string,"p_limit"?: number,"p_min_similarity"?: number }; Returns: {
              "content": string,"id": string,"similarity": number,"title": string
            }[]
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
