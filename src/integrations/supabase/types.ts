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
      AuditLog: {
        Row: {
          action: string
          changes: Json | null
          createdAt: string
          entity: string
          entityId: string
          id: string
          ipAddress: string | null
          userAgent: string | null
          userId: string | null
        }
        Insert: {
          action: string
          changes?: Json | null
          createdAt?: string
          entity: string
          entityId: string
          id?: string
          ipAddress?: string | null
          userAgent?: string | null
          userId?: string | null
        }
        Update: {
          action?: string
          changes?: Json | null
          createdAt?: string
          entity?: string
          entityId?: string
          id?: string
          ipAddress?: string | null
          userAgent?: string | null
          userId?: string | null
        }
        Relationships: []
      }
      creator_rankings: {
        Row: {
          created_at: string | null
          creator_id: string | null
          earnings_score: number | null
          id: string
          live_score: number | null
          rank_score: number | null
          unlock_score: number | null
          updated_at: string | null
          view_score: number | null
        }
        Insert: {
          created_at?: string | null
          creator_id?: string | null
          earnings_score?: number | null
          id?: string
          live_score?: number | null
          rank_score?: number | null
          unlock_score?: number | null
          updated_at?: string | null
          view_score?: number | null
        }
        Update: {
          created_at?: string | null
          creator_id?: string | null
          earnings_score?: number | null
          id?: string
          live_score?: number | null
          rank_score?: number | null
          unlock_score?: number | null
          updated_at?: string | null
          view_score?: number | null
        }
        Relationships: []
      }
      credit_scores: {
        Row: {
          calculated_at: string
          created_at: string
          expires_at: string
          factors: Json | null
          id: string
          risk_level: string
          score: number
          updated_at: string
          user_id: string
        }
        Insert: {
          calculated_at?: string
          created_at?: string
          expires_at?: string
          factors?: Json | null
          id?: string
          risk_level?: string
          score: number
          updated_at?: string
          user_id: string
        }
        Update: {
          calculated_at?: string
          created_at?: string
          expires_at?: string
          factors?: Json | null
          id?: string
          risk_level?: string
          score?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      identity_documents: {
        Row: {
          created_at: string
          document_number: string | null
          document_type: string
          document_url: string
          expires_at: string | null
          id: string
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string
          document_number?: string | null
          document_type: string
          document_url: string
          expires_at?: string | null
          id?: string
          updated_at?: string
          user_id: string
          verification_status?: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          document_number?: string | null
          document_type?: string
          document_url?: string
          expires_at?: string | null
          id?: string
          updated_at?: string
          user_id?: string
          verification_status?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      identity_verifications: {
        Row: {
          created_at: string | null
          document_url: string | null
          id: string
          status: string | null
          updated_at: string | null
          user_id: string | null
          verified_at: string | null
        }
        Insert: {
          created_at?: string | null
          document_url?: string | null
          id?: string
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          document_url?: string | null
          id?: string
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
          verified_at?: string | null
        }
        Relationships: []
      }
      integration_settings: {
        Row: {
          created_at: string
          id: string
          is_secret: boolean
          key: string
          service: string
          updated_at: string
          value: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_secret?: boolean
          key: string
          service: string
          updated_at?: string
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          is_secret?: boolean
          key?: string
          service?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      likes: {
        Row: {
          created_at: string | null
          id: string
          liked_id: string
          liker_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          liked_id: string
          liker_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          liked_id?: string
          liker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "likes_liked_id_fkey"
            columns: ["liked_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "likes_liker_id_fkey"
            columns: ["liker_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
        ]
      }
      Loan: {
        Row: {
          amount: number
          amountRepaid: number
          appliedAt: string
          approvedAt: string | null
          createdAt: string
          disbursedAt: string | null
          disbursementMethod: string
          disbursementTarget: string
          dueAt: string | null
          durationDays: number
          id: string
          interest: number
          interestRate: number
          status: Database["public"]["Enums"]["LoanStatus"]
          totalAmount: number
          updatedAt: string
          userId: string
        }
        Insert: {
          amount: number
          amountRepaid?: number
          appliedAt?: string
          approvedAt?: string | null
          createdAt?: string
          disbursedAt?: string | null
          disbursementMethod: string
          disbursementTarget: string
          dueAt?: string | null
          durationDays: number
          id?: string
          interest: number
          interestRate: number
          status?: Database["public"]["Enums"]["LoanStatus"]
          totalAmount: number
          updatedAt?: string
          userId: string
        }
        Update: {
          amount?: number
          amountRepaid?: number
          appliedAt?: string
          approvedAt?: string | null
          createdAt?: string
          disbursedAt?: string | null
          disbursementMethod?: string
          disbursementTarget?: string
          dueAt?: string | null
          durationDays?: number
          id?: string
          interest?: number
          interestRate?: number
          status?: Database["public"]["Enums"]["LoanStatus"]
          totalAmount?: number
          updatedAt?: string
          userId?: string
        }
        Relationships: [
          {
            foreignKeyName: "Loan_userId_fkey"
            columns: ["userId"]
            isOneToOne: false
            referencedRelation: "User"
            referencedColumns: ["id"]
          },
        ]
      }
      loan_applications: {
        Row: {
          address: string | null
          amount_approved: number | null
          amount_requested: number
          application_date: string
          approval_date: string | null
          created_at: string
          date_of_birth: string | null
          disbursed_at: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          employer_name: string | null
          employment_status: string | null
          full_name: string | null
          id: string
          id_document_url: string | null
          id_number: string | null
          job_title: string | null
          loan_product_id: string
          monthly_income: number | null
          phone_number: string | null
          proof_of_income_url: string | null
          purpose: string | null
          rejection_reason: string | null
          status: string
          updated_at: string
          user_id: string
          years_employed: number | null
        }
        Insert: {
          address?: string | null
          amount_approved?: number | null
          amount_requested: number
          application_date?: string
          approval_date?: string | null
          created_at?: string
          date_of_birth?: string | null
          disbursed_at?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          employer_name?: string | null
          employment_status?: string | null
          full_name?: string | null
          id?: string
          id_document_url?: string | null
          id_number?: string | null
          job_title?: string | null
          loan_product_id: string
          monthly_income?: number | null
          phone_number?: string | null
          proof_of_income_url?: string | null
          purpose?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
          user_id: string
          years_employed?: number | null
        }
        Update: {
          address?: string | null
          amount_approved?: number | null
          amount_requested?: number
          application_date?: string
          approval_date?: string | null
          created_at?: string
          date_of_birth?: string | null
          disbursed_at?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          employer_name?: string | null
          employment_status?: string | null
          full_name?: string | null
          id?: string
          id_document_url?: string | null
          id_number?: string | null
          job_title?: string | null
          loan_product_id?: string
          monthly_income?: number | null
          phone_number?: string | null
          proof_of_income_url?: string | null
          purpose?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          years_employed?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "loan_applications_loan_product_id_fkey"
            columns: ["loan_product_id"]
            isOneToOne: false
            referencedRelation: "loan_products"
            referencedColumns: ["id"]
          },
        ]
      }
      loan_products: {
        Row: {
          created_at: string
          description: string | null
          id: string
          interest_rate: number
          is_active: boolean | null
          max_amount: number
          min_amount: number
          name: string
          term_days: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          interest_rate: number
          is_active?: boolean | null
          max_amount: number
          min_amount: number
          name: string
          term_days: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          interest_rate?: number
          is_active?: boolean | null
          max_amount?: number
          min_amount?: number
          name?: string
          term_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      loans: {
        Row: {
          application_id: string | null
          created_at: string
          disbursement_date: string | null
          due_date: string
          id: string
          interest_rate: number
          loan_product_id: string
          mpesa_phone: string | null
          outstanding_balance: number
          principal_amount: number
          status: string
          term_days: number
          total_amount: number
          updated_at: string
          user_id: string
        }
        Insert: {
          application_id?: string | null
          created_at?: string
          disbursement_date?: string | null
          due_date: string
          id?: string
          interest_rate: number
          loan_product_id: string
          mpesa_phone?: string | null
          outstanding_balance: number
          principal_amount: number
          status?: string
          term_days: number
          total_amount: number
          updated_at?: string
          user_id: string
        }
        Update: {
          application_id?: string | null
          created_at?: string
          disbursement_date?: string | null
          due_date?: string
          id?: string
          interest_rate?: number
          loan_product_id?: string
          mpesa_phone?: string | null
          outstanding_balance?: number
          principal_amount?: number
          status?: string
          term_days?: number
          total_amount?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loans_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "loan_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loans_loan_product_id_fkey"
            columns: ["loan_product_id"]
            isOneToOne: false
            referencedRelation: "loan_products"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          created_at: string | null
          id: string
          user1_id: string
          user2_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          user1_id: string
          user2_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          user1_id?: string
          user2_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "matches_user1_id_fkey"
            columns: ["user1_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_user2_id_fkey"
            columns: ["user2_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
        ]
      }
      message_quotas: {
        Row: {
          created_at: string | null
          id: string
          last_reset_date: string | null
          messages_sent_today: number | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          last_reset_date?: string | null
          messages_sent_today?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          last_reset_date?: string | null
          messages_sent_today?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          created_at: string | null
          id: string
          read: boolean | null
          receiver_id: string
          sender_id: string
          text: string
          timestamp: number | null
          voice_duration_seconds: number | null
          voice_note_url: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          read?: boolean | null
          receiver_id: string
          sender_id: string
          text: string
          timestamp?: number | null
          voice_duration_seconds?: number | null
          voice_note_url?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          read?: boolean | null
          receiver_id?: string
          sender_id?: string
          text?: string
          timestamp?: number | null
          voice_duration_seconds?: number | null
          voice_note_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          content: string | null
          created_at: string | null
          data: Json | null
          id: string
          read: boolean | null
          target_id: string | null
          target_type: string | null
          title: string
          type: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          actor_id?: string | null
          content?: string | null
          created_at?: string | null
          data?: Json | null
          id?: string
          read?: boolean | null
          target_id?: string | null
          target_type?: string | null
          title: string
          type: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          actor_id?: string | null
          content?: string | null
          created_at?: string | null
          data?: Json | null
          id?: string
          read?: boolean | null
          target_id?: string | null
          target_type?: string | null
          title?: string
          type?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          loan_id: string
          mpesa_receipt_number: string | null
          notes: string | null
          payment_date: string
          payment_method: string
          processed_date: string | null
          status: string
          transaction_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          loan_id: string
          mpesa_receipt_number?: string | null
          notes?: string | null
          payment_date?: string
          payment_method?: string
          processed_date?: string | null
          status?: string
          transaction_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          loan_id?: string
          mpesa_receipt_number?: string | null
          notes?: string | null
          payment_date?: string
          payment_method?: string
          processed_date?: string | null
          status?: string
          transaction_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
        ]
      }
      Penalty: {
        Row: {
          amount: number
          createdAt: string
          id: string
          loanId: string
          reason: string | null
          type: string
        }
        Insert: {
          amount: number
          createdAt?: string
          id?: string
          loanId: string
          reason?: string | null
          type: string
        }
        Update: {
          amount?: number
          createdAt?: string
          id?: string
          loanId?: string
          reason?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "Penalty_loanId_fkey"
            columns: ["loanId"]
            isOneToOne: false
            referencedRelation: "Loan"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_videos: {
        Row: {
          approved: boolean | null
          created_at: string | null
          description: string | null
          duration_seconds: number
          id: string
          is_verified: boolean | null
          likes: number | null
          thumbnail_url: string | null
          title: string | null
          updated_at: string | null
          user_id: string
          video_url: string
          views: number | null
        }
        Insert: {
          approved?: boolean | null
          created_at?: string | null
          description?: string | null
          duration_seconds: number
          id?: string
          is_verified?: boolean | null
          likes?: number | null
          thumbnail_url?: string | null
          title?: string | null
          updated_at?: string | null
          user_id: string
          video_url: string
          views?: number | null
        }
        Update: {
          approved?: boolean | null
          created_at?: string | null
          description?: string | null
          duration_seconds?: number
          id?: string
          is_verified?: boolean | null
          likes?: number | null
          thumbnail_url?: string | null
          title?: string | null
          updated_at?: string | null
          user_id?: string
          video_url?: string
          views?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_videos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          avatar_url: string | null
          created_at: string
          date_of_birth: string | null
          display_name: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          employer_name: string | null
          employment_status: string | null
          full_name: string | null
          id: string
          id_number: string | null
          job_title: string | null
          kyc_document_url: string | null
          monthly_income: number | null
          mpesa_phone: string | null
          phone_number: string | null
          preferred_payment_method: string | null
          updated_at: string
          years_employed: number | null
        }
        Insert: {
          address?: string | null
          avatar_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          display_name?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          employer_name?: string | null
          employment_status?: string | null
          full_name?: string | null
          id: string
          id_number?: string | null
          job_title?: string | null
          kyc_document_url?: string | null
          monthly_income?: number | null
          mpesa_phone?: string | null
          phone_number?: string | null
          preferred_payment_method?: string | null
          updated_at?: string
          years_employed?: number | null
        }
        Update: {
          address?: string | null
          avatar_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          display_name?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          employer_name?: string | null
          employment_status?: string | null
          full_name?: string | null
          id?: string
          id_number?: string | null
          job_title?: string | null
          kyc_document_url?: string | null
          monthly_income?: number | null
          mpesa_phone?: string | null
          phone_number?: string | null
          preferred_payment_method?: string | null
          updated_at?: string
          years_employed?: number | null
        }
        Relationships: []
      }
      profiles_legacy: {
        Row: {
          age: number | null
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          email: string | null
          full_name: string | null
          gender: string | null
          id: string
          is_admin: boolean | null
          looking_for: string | null
          name: string | null
          online: boolean | null
          photo: string | null
          photos: string | null
          preference: string | null
          role: string | null
        }
        Insert: {
          age?: number | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          gender?: string | null
          id: string
          is_admin?: boolean | null
          looking_for?: string | null
          name?: string | null
          online?: boolean | null
          photo?: string | null
          photos?: string | null
          preference?: string | null
          role?: string | null
        }
        Update: {
          age?: number | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          is_admin?: boolean | null
          looking_for?: string | null
          name?: string | null
          online?: boolean | null
          photo?: string | null
          photos?: string | null
          preference?: string | null
          role?: string | null
        }
        Relationships: []
      }
      RefreshToken: {
        Row: {
          createdAt: string
          expiresAt: string
          id: string
          revoked: boolean
          token: string
          userId: string
        }
        Insert: {
          createdAt?: string
          expiresAt: string
          id?: string
          revoked?: boolean
          token: string
          userId: string
        }
        Update: {
          createdAt?: string
          expiresAt?: string
          id?: string
          revoked?: boolean
          token?: string
          userId?: string
        }
        Relationships: [
          {
            foreignKeyName: "RefreshToken_userId_fkey"
            columns: ["userId"]
            isOneToOne: false
            referencedRelation: "User"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_tiers: {
        Row: {
          billing_period: string
          can_message_unmatched: boolean | null
          can_see_likes: boolean | null
          created_at: string | null
          description: string | null
          features: Json | null
          id: string
          is_active: boolean | null
          message_limit: number | null
          name: string
          price_ksh: number
          priority_visibility: boolean | null
          show_ads: boolean | null
          slug: string
          verified_badge: boolean | null
        }
        Insert: {
          billing_period: string
          can_message_unmatched?: boolean | null
          can_see_likes?: boolean | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          message_limit?: number | null
          name: string
          price_ksh: number
          priority_visibility?: boolean | null
          show_ads?: boolean | null
          slug: string
          verified_badge?: boolean | null
        }
        Update: {
          billing_period?: string
          can_message_unmatched?: boolean | null
          can_see_likes?: boolean | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          message_limit?: number | null
          name?: string
          price_ksh?: number
          priority_visibility?: boolean | null
          show_ads?: boolean | null
          slug?: string
          verified_badge?: boolean | null
        }
        Relationships: []
      }
      Transaction: {
        Row: {
          amount: number
          createdAt: string
          externalReference: string | null
          id: string
          loanId: string | null
          method: string
          providerResponse: Json | null
          status: Database["public"]["Enums"]["TransactionStatus"]
          type: Database["public"]["Enums"]["TransactionType"]
          updatedAt: string
          userId: string
        }
        Insert: {
          amount: number
          createdAt?: string
          externalReference?: string | null
          id?: string
          loanId?: string | null
          method: string
          providerResponse?: Json | null
          status?: Database["public"]["Enums"]["TransactionStatus"]
          type: Database["public"]["Enums"]["TransactionType"]
          updatedAt?: string
          userId: string
        }
        Update: {
          amount?: number
          createdAt?: string
          externalReference?: string | null
          id?: string
          loanId?: string | null
          method?: string
          providerResponse?: Json | null
          status?: Database["public"]["Enums"]["TransactionStatus"]
          type?: Database["public"]["Enums"]["TransactionType"]
          updatedAt?: string
          userId?: string
        }
        Relationships: [
          {
            foreignKeyName: "Transaction_loanId_fkey"
            columns: ["loanId"]
            isOneToOne: false
            referencedRelation: "Loan"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "Transaction_userId_fkey"
            columns: ["userId"]
            isOneToOne: false
            referencedRelation: "User"
            referencedColumns: ["id"]
          },
        ]
      }
      User: {
        Row: {
          createdAt: string
          creditLimit: number
          deletedAt: string | null
          email: string
          id: string
          idBackUrl: string | null
          idFrontUrl: string | null
          idNumber: string
          isAdmin: boolean
          kycRejectedAt: string | null
          kycRejectionReason: string | null
          kycReviewedAt: string | null
          kycStatus: Database["public"]["Enums"]["KYCStatus"]
          kycSubmittedAt: string | null
          kycVerifiedAt: string | null
          name: string
          passwordHash: string
          phone: string
          selfieUrl: string | null
          updatedAt: string
        }
        Insert: {
          createdAt?: string
          creditLimit?: number
          deletedAt?: string | null
          email: string
          id?: string
          idBackUrl?: string | null
          idFrontUrl?: string | null
          idNumber: string
          isAdmin?: boolean
          kycRejectedAt?: string | null
          kycRejectionReason?: string | null
          kycReviewedAt?: string | null
          kycStatus?: Database["public"]["Enums"]["KYCStatus"]
          kycSubmittedAt?: string | null
          kycVerifiedAt?: string | null
          name: string
          passwordHash: string
          phone: string
          selfieUrl?: string | null
          updatedAt?: string
        }
        Update: {
          createdAt?: string
          creditLimit?: number
          deletedAt?: string | null
          email?: string
          id?: string
          idBackUrl?: string | null
          idFrontUrl?: string | null
          idNumber?: string
          isAdmin?: boolean
          kycRejectedAt?: string | null
          kycRejectionReason?: string | null
          kycReviewedAt?: string | null
          kycStatus?: Database["public"]["Enums"]["KYCStatus"]
          kycSubmittedAt?: string | null
          kycVerifiedAt?: string | null
          name?: string
          passwordHash?: string
          phone?: string
          selfieUrl?: string | null
          updatedAt?: string
        }
        Relationships: []
      }
      user_subscriptions: {
        Row: {
          auto_renew: boolean | null
          created_at: string | null
          end_date: string | null
          id: string
          payment_method_id: string | null
          start_date: string | null
          status: string
          tier_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          auto_renew?: boolean | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          payment_method_id?: string | null
          start_date?: string | null
          status?: string
          tier_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          auto_renew?: boolean | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          payment_method_id?: string | null
          start_date?: string | null
          status?: string
          tier_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_subscriptions_tier_id_fkey"
            columns: ["tier_id"]
            isOneToOne: false
            referencedRelation: "subscription_tiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
        ]
      }
      video_categories: {
        Row: {
          active: boolean | null
          color: string
          created_at: string | null
          description: string | null
          icon: string
          id: string
          name: string
          order: number | null
          slug: string
          updated_at: string | null
        }
        Insert: {
          active?: boolean | null
          color?: string
          created_at?: string | null
          description?: string | null
          icon: string
          id?: string
          name: string
          order?: number | null
          slug: string
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          color?: string
          created_at?: string | null
          description?: string | null
          icon?: string
          id?: string
          name?: string
          order?: number | null
          slug?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      video_interactions: {
        Row: {
          created_at: string | null
          id: string
          type: string
          user_id: string
          video_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          type: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          type?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_interactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_interactions_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_watch_history: {
        Row: {
          completed: boolean | null
          id: string
          user_id: string
          video_id: string
          watch_duration_seconds: number | null
          watched_at: string | null
        }
        Insert: {
          completed?: boolean | null
          id?: string
          user_id: string
          video_id: string
          watch_duration_seconds?: number | null
          watched_at?: string | null
        }
        Update: {
          completed?: boolean | null
          id?: string
          user_id?: string
          video_id?: string
          watch_duration_seconds?: number | null
          watched_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_watch_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_watch_history_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          approved: boolean | null
          category_id: string | null
          created_at: string | null
          creator_id: string | null
          description: string | null
          duration_seconds: number | null
          featured: boolean | null
          id: string
          is_premium: boolean | null
          likes: number | null
          shares: number | null
          tags: string[] | null
          thumbnail_url: string | null
          title: string
          updated_at: string | null
          url: string
          views: number | null
        }
        Insert: {
          approved?: boolean | null
          category_id?: string | null
          created_at?: string | null
          creator_id?: string | null
          description?: string | null
          duration_seconds?: number | null
          featured?: boolean | null
          id?: string
          is_premium?: boolean | null
          likes?: number | null
          shares?: number | null
          tags?: string[] | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string | null
          url: string
          views?: number | null
        }
        Update: {
          approved?: boolean | null
          category_id?: string | null
          created_at?: string | null
          creator_id?: string | null
          description?: string | null
          duration_seconds?: number | null
          featured?: boolean | null
          id?: string
          is_premium?: boolean | null
          likes?: number | null
          shares?: number | null
          tags?: string[] | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string | null
          url?: string
          views?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "videos_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "video_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_transactions: {
        Row: {
          amount_ksh: number
          balance_after: number
          balance_before: number
          created_at: string | null
          description: string
          id: string
          reference_id: string | null
          reference_type: string | null
          type: string
          user_id: string
          wallet_id: string
        }
        Insert: {
          amount_ksh: number
          balance_after: number
          balance_before: number
          created_at?: string | null
          description: string
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          type: string
          user_id: string
          wallet_id: string
        }
        Update: {
          amount_ksh?: number
          balance_after?: number
          balance_before?: number
          created_at?: string | null
          description?: string
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          type?: string
          user_id?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          balance_ksh: number
          created_at: string | null
          id: string
          total_deposited: number | null
          total_earned: number | null
          total_spent: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          balance_ksh?: number
          created_at?: string | null
          id?: string
          total_deposited?: number | null
          total_earned?: number | null
          total_spent?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          balance_ksh?: number
          created_at?: string | null
          id?: string
          total_deposited?: number | null
          total_earned?: number | null
          total_spent?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles_legacy"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      credit_wallet: {
        Args: {
          p_amount: number
          p_ref_id: string
          p_type: string
          p_user_id: string
        }
        Returns: Json
      }
      increment_video_likes: { Args: { video_id: string }; Returns: undefined }
      increment_video_views: { Args: { video_id: string }; Returns: undefined }
    }
    Enums: {
      KYCStatus: "PENDING" | "SUBMITTED" | "VERIFIED" | "REJECTED"
      LoanStatus:
        | "PENDING"
        | "APPROVED"
        | "REJECTED"
        | "ACTIVE"
        | "OVERDUE"
        | "REPAID"
        | "DEFAULT"
      TransactionStatus: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED"
      TransactionType: "DISBURSEMENT" | "REPAYMENT" | "PENALTY_PAYMENT"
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
    Enums: {
      KYCStatus: ["PENDING", "SUBMITTED", "VERIFIED", "REJECTED"],
      LoanStatus: [
        "PENDING",
        "APPROVED",
        "REJECTED",
        "ACTIVE",
        "OVERDUE",
        "REPAID",
        "DEFAULT",
      ],
      TransactionStatus: ["PENDING", "PROCESSING", "COMPLETED", "FAILED"],
      TransactionType: ["DISBURSEMENT", "REPAYMENT", "PENALTY_PAYMENT"],
    },
  },
} as const
