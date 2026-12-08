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
      academic_documents: {
        Row: {
          created_at: string
          extracted_skills: string[]
          file_path: string
          id: string
          profile_role: Database["public"]["Enums"]["profile_role"]
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          extracted_skills?: string[]
          file_path: string
          id?: string
          profile_role: Database["public"]["Enums"]["profile_role"]
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          extracted_skills?: string[]
          file_path?: string
          id?: string
          profile_role?: Database["public"]["Enums"]["profile_role"]
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      activity_logs: {
        Row: {
          action: string
          created_at: string
          entity: string | null
          id: string
          meta: NonNullable<Json>
          organization_id: string | null
          organization_type: string | null
          scope_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          entity?: string | null
          id?: string
          meta?: NonNullable<Json>
          organization_id?: string | null
          organization_type?: string | null
          scope_id?: string | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          entity?: string | null
          id?: string
          meta?: NonNullable<Json>
          organization_id?: string | null
          organization_type?: string | null
          scope_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      assessment_attempts: {
        Row: {
          created_at: string
          id: string
          module_id: string
          passed: boolean
          profile_role: Database["public"]["Enums"]["profile_role"]
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          module_id: string
          passed: boolean
          profile_role: Database["public"]["Enums"]["profile_role"]
          score: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          module_id?: string
          passed?: boolean
          profile_role?: Database["public"]["Enums"]["profile_role"]
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_attempts_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      author_balances: {
        Row: {
          balance_cents: number
          fund_type: string
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance_cents?: number
          fund_type: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          balance_cents?: number
          fund_type?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      author_scores: {
        Row: {
          alerts: string[]
          amount_cents: number
          approved_minutes: number | null
          audience: number
          bonus_cents: number | null
          certificates: number | null
          compensation_cents: number | null
          completion: number
          equal_cents: number | null
          final_score: number
          fund_type: string
          gross_cents: number | null
          id: string
          minutes: number | null
          month: string
          owner_id: string
          payment_status: string
          performance_cents: number | null
          production: number
          students: number | null
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          alerts?: string[]
          amount_cents: number
          approved_minutes?: number | null
          audience: number
          bonus_cents?: number | null
          certificates?: number | null
          compensation_cents?: number | null
          completion: number
          equal_cents?: number | null
          final_score: number
          fund_type: string
          gross_cents?: number | null
          id?: string
          minutes?: number | null
          month: string
          owner_id: string
          payment_status?: string
          performance_cents?: number | null
          production: number
          students?: number | null
          verification_status?: string
        }
        Update: {
          alerts?: string[]
          amount_cents?: number
          approved_minutes?: number | null
          audience?: number
          bonus_cents?: number | null
          certificates?: number | null
          compensation_cents?: number | null
          completion?: number
          equal_cents?: number | null
          final_score?: number
          fund_type?: string
          gross_cents?: number | null
          id?: string
          minutes?: number | null
          month?: string
          owner_id?: string
          payment_status?: string
          performance_cents?: number | null
          production?: number
          students?: number | null
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "author_scores_month_fkey"
            columns: ["month"]
            isOneToOne: false
            referencedRelation: "monthly_funds"
            referencedColumns: ["month"]
          },
        ]
      }
      behavioral_tests: {
        Row: {
          id: string
          profile_label: string | null
          profile_role: Database["public"]["Enums"]["profile_role"]
          result: NonNullable<Json>
          taken_at: string
          test_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          profile_label?: string | null
          profile_role?: Database["public"]["Enums"]["profile_role"]
          result?: NonNullable<Json>
          taken_at?: string
          test_type?: string
          user_id: string
        }
        Update: {
          id?: string
          profile_label?: string | null
          profile_role?: Database["public"]["Enums"]["profile_role"]
          result?: NonNullable<Json>
          taken_at?: string
          test_type?: string
          user_id?: string
        }
        Relationships: []
      }
      cat_area_profile: {
        Row: {
          area_code: string
          competency_code: string
          position: number
          variant: string
          weight: number
          weight_label: string
        }
        ComputedFields: never
        Insert: {
          area_code: string
          competency_code: string
          position: number
          variant: string
          weight: number
          weight_label: string
        }
        Update: {
          area_code?: string
          competency_code?: string
          position?: number
          variant?: string
          weight?: number
          weight_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "cat_area_profile_area_code_fkey"
            columns: ["area_code"]
            isOneToOne: false
            referencedRelation: "cat_areas"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "cat_area_profile_competency_code_fkey"
            columns: ["competency_code"]
            isOneToOne: false
            referencedRelation: "cat_competencies"
            referencedColumns: ["code"]
          },
        ]
      }
      cat_areas: {
        Row: {
          code: string
          general_code: string
          general_name: string
          name: string
          specific_code: string
          specific_name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          general_code: string
          general_name: string
          name: string
          specific_code: string
          specific_name: string
        }
        Update: {
          code?: string
          general_code?: string
          general_name?: string
          name?: string
          specific_code?: string
          specific_name?: string
        }
        Relationships: []
      }
      cat_competencies: {
        Row: {
          catalog_area: string
          code: string
          description: string
          general_name: string | null
          kind: string
          name: string
          specific_code: string | null
          specific_name: string | null
          status: string
          synonyms: string
        }
        ComputedFields: never
        Insert: {
          catalog_area: string
          code: string
          description?: string
          general_name?: string | null
          kind: string
          name: string
          specific_code?: string | null
          specific_name?: string | null
          status?: string
          synonyms?: string
        }
        Update: {
          catalog_area?: string
          code?: string
          description?: string
          general_name?: string | null
          kind?: string
          name?: string
          specific_code?: string | null
          specific_name?: string | null
          status?: string
          synonyms?: string
        }
        Relationships: []
      }
      cat_competency_terms: {
        Row: {
          acronym: boolean
          competency_code: string
          term: string
          term_class: string
          term_key: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          acronym?: boolean
          competency_code: string
          term: string
          term_class: string
          term_key: string
          weight: number
        }
        Update: {
          acronym?: boolean
          competency_code?: string
          term?: string
          term_class?: string
          term_key?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "cat_competency_terms_competency_code_fkey"
            columns: ["competency_code"]
            isOneToOne: false
            referencedRelation: "cat_competencies"
            referencedColumns: ["code"]
          },
        ]
      }
      cat_course_competency: {
        Row: {
          competency_code: string
          course_code: string
          origin: string
          position: number
          weight: number
          weight_label: string
        }
        ComputedFields: never
        Insert: {
          competency_code: string
          course_code: string
          origin: string
          position: number
          weight: number
          weight_label: string
        }
        Update: {
          competency_code?: string
          course_code?: string
          origin?: string
          position?: number
          weight?: number
          weight_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "cat_course_competency_competency_code_fkey"
            columns: ["competency_code"]
            isOneToOne: false
            referencedRelation: "cat_competencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "cat_course_competency_course_code_fkey"
            columns: ["course_code"]
            isOneToOne: false
            referencedRelation: "cat_courses"
            referencedColumns: ["code"]
          },
        ]
      }
      cat_courses: {
        Row: {
          area_code: string | null
          code: string
          distance_rule: string | null
          exact_area: string | null
          general_name: string | null
          level: string
          minimum_hours: number | null
          name: string
          official_base: string | null
          official_code: string | null
          source_group: string | null
          specific_name: string | null
          status: string
          synonyms: string
        }
        ComputedFields: never
        Insert: {
          area_code?: string | null
          code: string
          distance_rule?: string | null
          exact_area?: string | null
          general_name?: string | null
          level: string
          minimum_hours?: number | null
          name: string
          official_base?: string | null
          official_code?: string | null
          source_group?: string | null
          specific_name?: string | null
          status?: string
          synonyms?: string
        }
        Update: {
          area_code?: string | null
          code?: string
          distance_rule?: string | null
          exact_area?: string | null
          general_name?: string | null
          level?: string
          minimum_hours?: number | null
          name?: string
          official_base?: string | null
          official_code?: string | null
          source_group?: string | null
          specific_name?: string | null
          status?: string
          synonyms?: string
        }
        Relationships: [
          {
            foreignKeyName: "cat_courses_area_code_fkey"
            columns: ["area_code"]
            isOneToOne: false
            referencedRelation: "cat_areas"
            referencedColumns: ["code"]
          },
        ]
      }
      cat_engine_settings: {
        Row: {
          certificate_uplift: number
          destinations_per_user: number
          exam_unlock_pct: number
          id: boolean
          max_competency_per_lesson: number
          max_suggestion_per_lesson: number
          max_term_repetition: number
          min_acronym_length: number
          min_competencies_for_suggestion: number
          min_distinct_terms: number
          min_evidence: number
          module_cap_absolute: number
          module_cap_per_lesson: number
          reference_minutes_advanced: number
          reference_minutes_basic: number
          reference_minutes_intermediate: number
          reference_minutes_social_advanced: number
          reference_minutes_social_basic: number
          reference_minutes_social_intermediate: number
          secondary_threshold: number
          single_signal_score: number
          test_retake_days: number
          test_weight_social: number
          test_weight_technical: number
          verify_floor_minutes: number
          weight_name: number
          weight_negative: number
          weight_strong: number
          weight_support: number
          weight_synonym: number
        }
        ComputedFields: never
        Insert: {
          certificate_uplift?: number
          destinations_per_user?: number
          exam_unlock_pct?: number
          id?: boolean
          max_competency_per_lesson?: number
          max_suggestion_per_lesson?: number
          max_term_repetition?: number
          min_acronym_length?: number
          min_competencies_for_suggestion?: number
          min_distinct_terms?: number
          min_evidence?: number
          module_cap_absolute?: number
          module_cap_per_lesson?: number
          reference_minutes_advanced?: number
          reference_minutes_basic?: number
          reference_minutes_intermediate?: number
          reference_minutes_social_advanced?: number
          reference_minutes_social_basic?: number
          reference_minutes_social_intermediate?: number
          secondary_threshold?: number
          single_signal_score?: number
          test_retake_days?: number
          test_weight_social?: number
          test_weight_technical?: number
          verify_floor_minutes?: number
          weight_name?: number
          weight_negative?: number
          weight_strong?: number
          weight_support?: number
          weight_synonym?: number
        }
        Update: {
          certificate_uplift?: number
          destinations_per_user?: number
          exam_unlock_pct?: number
          id?: boolean
          max_competency_per_lesson?: number
          max_suggestion_per_lesson?: number
          max_term_repetition?: number
          min_acronym_length?: number
          min_competencies_for_suggestion?: number
          min_distinct_terms?: number
          min_evidence?: number
          module_cap_absolute?: number
          module_cap_per_lesson?: number
          reference_minutes_advanced?: number
          reference_minutes_basic?: number
          reference_minutes_intermediate?: number
          reference_minutes_social_advanced?: number
          reference_minutes_social_basic?: number
          reference_minutes_social_intermediate?: number
          secondary_threshold?: number
          single_signal_score?: number
          test_retake_days?: number
          test_weight_social?: number
          test_weight_technical?: number
          verify_floor_minutes?: number
          weight_name?: number
          weight_negative?: number
          weight_strong?: number
          weight_support?: number
          weight_synonym?: number
        }
        Relationships: []
      }
      cat_ies: {
        Row: {
          academic_organization: string | null
          accreditation_type: string | null
          acronym: string | null
          administrative_category: string | null
          campus_count: number
          category: string | null
          ci: string | null
          ci_distance: string | null
          ci_distance_year: string | null
          ci_year: string | null
          city: string | null
          code: string
          director: string | null
          email: string | null
          flags: string | null
          founded_at: string | null
          igc: string | null
          igc_year: string | null
          legal_representative: string | null
          name: string
          phone: string | null
          sponsor: string | null
          sponsor_cnpj: string | null
          sponsor_code: string | null
          sponsor_legal_nature: string | null
          state: string | null
          status: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          academic_organization?: string | null
          accreditation_type?: string | null
          acronym?: string | null
          administrative_category?: string | null
          campus_count?: number
          category?: string | null
          ci?: string | null
          ci_distance?: string | null
          ci_distance_year?: string | null
          ci_year?: string | null
          city?: string | null
          code: string
          director?: string | null
          email?: string | null
          flags?: string | null
          founded_at?: string | null
          igc?: string | null
          igc_year?: string | null
          legal_representative?: string | null
          name: string
          phone?: string | null
          sponsor?: string | null
          sponsor_cnpj?: string | null
          sponsor_code?: string | null
          sponsor_legal_nature?: string | null
          state?: string | null
          status?: string
          website?: string | null
        }
        Update: {
          academic_organization?: string | null
          accreditation_type?: string | null
          acronym?: string | null
          administrative_category?: string | null
          campus_count?: number
          category?: string | null
          ci?: string | null
          ci_distance?: string | null
          ci_distance_year?: string | null
          ci_year?: string | null
          city?: string | null
          code?: string
          director?: string | null
          email?: string | null
          flags?: string | null
          founded_at?: string | null
          igc?: string | null
          igc_year?: string | null
          legal_representative?: string | null
          name?: string
          phone?: string | null
          sponsor?: string | null
          sponsor_cnpj?: string | null
          sponsor_code?: string | null
          sponsor_legal_nature?: string | null
          state?: string | null
          status?: string
          website?: string | null
        }
        Relationships: []
      }
      cat_ies_campus: {
        Row: {
          acronym: string | null
          address: string | null
          address_type: string | null
          city: string | null
          code: string
          district: string | null
          email: string | null
          ies_code: string
          ies_name: string
          phone: string | null
          postal_code: string | null
          state: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          acronym?: string | null
          address?: string | null
          address_type?: string | null
          city?: string | null
          code: string
          district?: string | null
          email?: string | null
          ies_code: string
          ies_name: string
          phone?: string | null
          postal_code?: string | null
          state?: string | null
          status?: string
        }
        Update: {
          acronym?: string | null
          address?: string | null
          address_type?: string | null
          city?: string | null
          code?: string
          district?: string | null
          email?: string | null
          ies_code?: string
          ies_name?: string
          phone?: string | null
          postal_code?: string | null
          state?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "cat_ies_campus_ies_code_fkey"
            columns: ["ies_code"]
            isOneToOne: false
            referencedRelation: "cat_ies"
            referencedColumns: ["code"]
          },
        ]
      }
      cat_occupation_competency: {
        Row: {
          competency_code: string
          occupation_code: string
          origin: string
          position: number
          weight: number
          weight_label: string
        }
        ComputedFields: never
        Insert: {
          competency_code: string
          occupation_code: string
          origin: string
          position: number
          weight: number
          weight_label: string
        }
        Update: {
          competency_code?: string
          occupation_code?: string
          origin?: string
          position?: number
          weight?: number
          weight_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "cat_occupation_competency_competency_code_fkey"
            columns: ["competency_code"]
            isOneToOne: false
            referencedRelation: "cat_competencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "cat_occupation_competency_occupation_code_fkey"
            columns: ["occupation_code"]
            isOneToOne: false
            referencedRelation: "cat_occupations"
            referencedColumns: ["code"]
          },
        ]
      }
      cat_occupation_equivalences: {
        Row: {
          cbo: string | null
          esco_id: string | null
          esco_label: string | null
          isco: string | null
          occupation_code: string
          status: string | null
        }
        ComputedFields: never
        Insert: {
          cbo?: string | null
          esco_id?: string | null
          esco_label?: string | null
          isco?: string | null
          occupation_code: string
          status?: string | null
        }
        Update: {
          cbo?: string | null
          esco_id?: string | null
          esco_label?: string | null
          isco?: string | null
          occupation_code?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cat_occupation_equivalences_occupation_code_fkey"
            columns: ["occupation_code"]
            isOneToOne: true
            referencedRelation: "cat_occupations"
            referencedColumns: ["code"]
          },
        ]
      }
      cat_occupation_families: {
        Row: {
          cluster: string
          code: string
          name: string
          occupation_count: number
        }
        ComputedFields: never
        Insert: {
          cluster: string
          code: string
          name: string
          occupation_count?: number
        }
        Update: {
          cluster?: string
          code?: string
          name?: string
          occupation_count?: number
        }
        Relationships: []
      }
      cat_occupations: {
        Row: {
          area_code: string | null
          code: string
          family_code: string | null
          family_name: string | null
          name: string
          note: string | null
          origin: string | null
          review_flag: string | null
          status: string
          synonyms: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          area_code?: string | null
          code: string
          family_code?: string | null
          family_name?: string | null
          name: string
          note?: string | null
          origin?: string | null
          review_flag?: string | null
          status?: string
          synonyms?: string
          visibility?: string
        }
        Update: {
          area_code?: string | null
          code?: string
          family_code?: string | null
          family_name?: string | null
          name?: string
          note?: string | null
          origin?: string | null
          review_flag?: string | null
          status?: string
          synonyms?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "cat_occupations_area_code_fkey"
            columns: ["area_code"]
            isOneToOne: false
            referencedRelation: "cat_areas"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "cat_occupations_family_code_fkey"
            columns: ["family_code"]
            isOneToOne: false
            referencedRelation: "cat_occupation_families"
            referencedColumns: ["code"]
          },
        ]
      }
      cat_schools: {
        Row: {
          address: string | null
          category: string | null
          city: string | null
          dependency: string | null
          district: string | null
          district_code: string | null
          ibge_city_code: string | null
          immediate_region: string | null
          inep_code: string
          intermediate_region: string | null
          latitude: string | null
          location: string | null
          longitude: string | null
          name: string
          offers_elementary: boolean
          offers_high_school: boolean
          offers_professional: boolean
          offers_youth_adult: boolean
          operating_status: string | null
          phone: string | null
          postal_code: string | null
          region: string | null
          size: string | null
          stages: string | null
          state: string | null
          state_code: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          category?: string | null
          city?: string | null
          dependency?: string | null
          district?: string | null
          district_code?: string | null
          ibge_city_code?: string | null
          immediate_region?: string | null
          inep_code: string
          intermediate_region?: string | null
          latitude?: string | null
          location?: string | null
          longitude?: string | null
          name: string
          offers_elementary?: boolean
          offers_high_school?: boolean
          offers_professional?: boolean
          offers_youth_adult?: boolean
          operating_status?: string | null
          phone?: string | null
          postal_code?: string | null
          region?: string | null
          size?: string | null
          stages?: string | null
          state?: string | null
          state_code?: string | null
        }
        Update: {
          address?: string | null
          category?: string | null
          city?: string | null
          dependency?: string | null
          district?: string | null
          district_code?: string | null
          ibge_city_code?: string | null
          immediate_region?: string | null
          inep_code?: string
          intermediate_region?: string | null
          latitude?: string | null
          location?: string | null
          longitude?: string | null
          name?: string
          offers_elementary?: boolean
          offers_high_school?: boolean
          offers_professional?: boolean
          offers_youth_adult?: boolean
          operating_status?: string | null
          phone?: string | null
          postal_code?: string | null
          region?: string | null
          size?: string | null
          stages?: string | null
          state?: string | null
          state_code?: string | null
        }
        Relationships: []
      }
      cat_search_terms: {
        Row: {
          extra: string | null
          id: number
          kind: string
          match_type: string
          target_code: string
          target_name: string
          term: string
          term_key: string
        }
        ComputedFields: never
        Insert: {
          extra?: string | null
          id?: number
          kind: string
          match_type: string
          target_code: string
          target_name: string
          term: string
          term_key: string
        }
        Update: {
          extra?: string | null
          id?: number
          kind?: string
          match_type?: string
          target_code?: string
          target_name?: string
          term?: string
          term_key?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          icon: string
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          icon?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          icon?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      certificates: {
        Row: {
          assessment_id: string | null
          code: string
          complementary: boolean
          course_id: string
          hours: number
          id: string
          issued_at: string
          kind: string
          legacy: boolean
          module_id: string | null
          profile_role: Database["public"]["Enums"]["profile_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assessment_id?: string | null
          code?: string
          complementary?: boolean
          course_id: string
          hours?: number
          id?: string
          issued_at?: string
          kind?: string
          legacy?: boolean
          module_id?: string | null
          profile_role?: Database["public"]["Enums"]["profile_role"]
          user_id: string
        }
        Update: {
          assessment_id?: string | null
          code?: string
          complementary?: boolean
          course_id?: string
          hours?: number
          id?: string
          issued_at?: string
          kind?: string
          legacy?: boolean
          module_id?: string | null
          profile_role?: Database["public"]["Enums"]["profile_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessment_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          cnpj: string | null
          code: string
          created_at: string
          id: string
          industry: string | null
          name: string
          owner_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          cnpj?: string | null
          code: string
          created_at?: string
          id?: string
          industry?: string | null
          name: string
          owner_id?: string | null
          status?: string
        }
        Update: {
          cnpj?: string | null
          code?: string
          created_at?: string
          id?: string
          industry?: string | null
          name?: string
          owner_id?: string | null
          status?: string
        }
        Relationships: []
      }
      company_employees: {
        Row: {
          company_id: string
          current_position_id: string | null
          email: string
          ended_at: string | null
          full_name: string
          id: string
          scope_id: string | null
          started_at: string
          target_position_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          current_position_id?: string | null
          email: string
          ended_at?: string | null
          full_name: string
          id?: string
          scope_id?: string | null
          started_at?: string
          target_position_id?: string | null
          user_id: string
        }
        Update: {
          company_id?: string
          current_position_id?: string | null
          email?: string
          ended_at?: string | null
          full_name?: string
          id?: string
          scope_id?: string | null
          started_at?: string
          target_position_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_employees_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_employees_current_position_id_fkey"
            columns: ["current_position_id"]
            isOneToOne: false
            referencedRelation: "company_positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_employees_scope_id_fkey"
            columns: ["scope_id"]
            isOneToOne: false
            referencedRelation: "organization_scopes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_employees_target_position_id_fkey"
            columns: ["target_position_id"]
            isOneToOne: false
            referencedRelation: "company_positions"
            referencedColumns: ["id"]
          },
        ]
      }
      company_positions: {
        Row: {
          area: string
          company_id: string
          course_ids: string[]
          id: string
          name: string
          required_skills: string[]
          scope_id: string | null
        }
        ComputedFields: never
        Insert: {
          area?: string
          company_id: string
          course_ids?: string[]
          id?: string
          name: string
          required_skills?: string[]
          scope_id?: string | null
        }
        Update: {
          area?: string
          company_id?: string
          course_ids?: string[]
          id?: string
          name?: string
          required_skills?: string[]
          scope_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_positions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_positions_scope_id_fkey"
            columns: ["scope_id"]
            isOneToOne: false
            referencedRelation: "organization_scopes"
            referencedColumns: ["id"]
          },
        ]
      }
      course_modules: {
        Row: {
          course_id: string
          game: NonNullable<Json>
          hours: number
          id: string
          legacy: boolean
          position: number
          title: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          game?: NonNullable<Json>
          hours?: number
          id?: string
          legacy?: boolean
          position?: number
          title: string
        }
        Update: {
          course_id?: string
          game?: NonNullable<Json>
          hours?: number
          id?: string
          legacy?: boolean
          position?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_skills: {
        Row: {
          course_id: string
          skill_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          skill_id: string
        }
        Update: {
          course_id?: string
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_skills_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          approved_at: string | null
          catalog_area: string | null
          category_id: string | null
          completion_rate: number
          created_at: string
          description: string
          hours: number
          id: string
          institution_id: string | null
          instructor_id: string | null
          instructor_name: string
          level: string
          media_approved: boolean
          minutes_watched: number
          published: boolean
          rating: number
          scope_id: string | null
          slug: string
          status: string
          students_count: number
          title: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          catalog_area?: string | null
          category_id?: string | null
          completion_rate?: number
          created_at?: string
          description?: string
          hours?: number
          id?: string
          institution_id?: string | null
          instructor_id?: string | null
          instructor_name?: string
          level?: string
          media_approved?: boolean
          minutes_watched?: number
          published?: boolean
          rating?: number
          scope_id?: string | null
          slug: string
          status?: string
          students_count?: number
          title: string
        }
        Update: {
          approved_at?: string | null
          catalog_area?: string | null
          category_id?: string | null
          completion_rate?: number
          created_at?: string
          description?: string
          hours?: number
          id?: string
          institution_id?: string | null
          instructor_id?: string | null
          instructor_name?: string
          level?: string
          media_approved?: boolean
          minutes_watched?: number
          published?: boolean
          rating?: number
          scope_id?: string | null
          slug?: string
          status?: string
          students_count?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_scope_id_fkey"
            columns: ["scope_id"]
            isOneToOne: false
            referencedRelation: "organization_scopes"
            referencedColumns: ["id"]
          },
        ]
      }
      data_migration_log: {
        Row: {
          created_at: string
          id: string
          metric: string
          migration: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metric: string
          migration: string
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          metric?: string
          migration?: string
          value?: number
        }
        Relationships: []
      }
      employability_preferences: {
        Row: {
          area: string | null
          city: string | null
          contract_type: string | null
          matching_enabled: boolean
          profile_role: Database["public"]["Enums"]["profile_role"]
          salary_range: string | null
          state: string | null
          updated_at: string
          user_id: string
          work_model: string | null
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          city?: string | null
          contract_type?: string | null
          matching_enabled?: boolean
          profile_role?: Database["public"]["Enums"]["profile_role"]
          salary_range?: string | null
          state?: string | null
          updated_at?: string
          user_id: string
          work_model?: string | null
        }
        Update: {
          area?: string | null
          city?: string | null
          contract_type?: string | null
          matching_enabled?: boolean
          profile_role?: Database["public"]["Enums"]["profile_role"]
          salary_range?: string | null
          state?: string | null
          updated_at?: string
          user_id?: string
          work_model?: string | null
        }
        Relationships: []
      }
      enrollments: {
        Row: {
          completed_at: string | null
          course_id: string
          created_at: string
          id: string
          profile_role: Database["public"]["Enums"]["profile_role"]
          progress: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          course_id: string
          created_at?: string
          id?: string
          profile_role?: Database["public"]["Enums"]["profile_role"]
          progress?: number
          user_id: string
        }
        Update: {
          completed_at?: string | null
          course_id?: string
          created_at?: string
          id?: string
          profile_role?: Database["public"]["Enums"]["profile_role"]
          progress?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      fund_carryover: {
        Row: {
          bonus_cents: number
          equal_cents: number
          fund_type: string
          month: string
          performance_cents: number
        }
        ComputedFields: never
        Insert: {
          bonus_cents?: number
          equal_cents?: number
          fund_type: string
          month: string
          performance_cents?: number
        }
        Update: {
          bonus_cents?: number
          equal_cents?: number
          fund_type?: string
          month?: string
          performance_cents?: number
        }
        Relationships: []
      }
      fund_params: {
        Row: {
          bloco_cota: number
          cota_cheia_ate: number
          cota_reduzida: number
          dias_conta_nova: number
          fator_crescimento: number
          id: boolean
          janela_publicacao_meses: number
          limite_concentracao: number
          min_minutos_elegivel: number
          pct_bonus: number
          pct_contas_novas: number
          pct_desempenho: number
          pct_fundo_ies: number
          pct_igual: number
          pct_retencao_max: number
          valor_minimo_pagamento_cents: number
        }
        ComputedFields: never
        Insert: {
          bloco_cota?: number
          cota_cheia_ate?: number
          cota_reduzida?: number
          dias_conta_nova?: number
          fator_crescimento?: number
          id?: boolean
          janela_publicacao_meses?: number
          limite_concentracao?: number
          min_minutos_elegivel?: number
          pct_bonus?: number
          pct_contas_novas?: number
          pct_desempenho?: number
          pct_fundo_ies?: number
          pct_igual?: number
          pct_retencao_max?: number
          valor_minimo_pagamento_cents?: number
        }
        Update: {
          bloco_cota?: number
          cota_cheia_ate?: number
          cota_reduzida?: number
          dias_conta_nova?: number
          fator_crescimento?: number
          id?: boolean
          janela_publicacao_meses?: number
          limite_concentracao?: number
          min_minutos_elegivel?: number
          pct_bonus?: number
          pct_contas_novas?: number
          pct_desempenho?: number
          pct_fundo_ies?: number
          pct_igual?: number
          pct_retencao_max?: number
          valor_minimo_pagamento_cents?: number
        }
        Relationships: []
      }
      fund_settings: {
        Row: {
          audience_weight: number
          completion_weight: number
          id: boolean
          preset: string
          production_weight: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_weight?: number
          completion_weight?: number
          id?: boolean
          preset?: string
          production_weight?: number
          updated_at?: string
        }
        Update: {
          audience_weight?: number
          completion_weight?: number
          id?: boolean
          preset?: string
          production_weight?: number
          updated_at?: string
        }
        Relationships: []
      }
      ies_teachers: {
        Row: {
          created_at: string
          created_by: string
          id: string
          institution_id: string
          professor_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          institution_id: string
          professor_id: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          institution_id?: string
          professor_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ies_teachers_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      institutions: {
        Row: {
          campus_code: string | null
          city: string | null
          cnpj: string | null
          created_at: string
          id: string
          ies_code: string | null
          name: string
          owner_id: string | null
          state: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          campus_code?: string | null
          city?: string | null
          cnpj?: string | null
          created_at?: string
          id?: string
          ies_code?: string | null
          name: string
          owner_id?: string | null
          state?: string | null
          status?: string
        }
        Update: {
          campus_code?: string | null
          city?: string | null
          cnpj?: string | null
          created_at?: string
          id?: string
          ies_code?: string | null
          name?: string
          owner_id?: string | null
          state?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "institutions_campus_code_fkey"
            columns: ["campus_code"]
            isOneToOne: false
            referencedRelation: "cat_ies_campus"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "institutions_ies_code_fkey"
            columns: ["ies_code"]
            isOneToOne: false
            referencedRelation: "cat_ies"
            referencedColumns: ["code"]
          },
        ]
      }
      job_competencies: {
        Row: {
          competency_code: string
          job_id: string
          minimum_level: string
          requirement: string
        }
        ComputedFields: never
        Insert: {
          competency_code: string
          job_id: string
          minimum_level?: string
          requirement: string
        }
        Update: {
          competency_code?: string
          job_id?: string
          minimum_level?: string
          requirement?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_competencies_competency_code_fkey"
            columns: ["competency_code"]
            isOneToOne: false
            referencedRelation: "cat_competencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "job_competencies_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          area: string
          city: string | null
          company_id: string
          contract_type: string
          created_at: string
          culture_fit: string | null
          description: string
          desired_skills: string[]
          id: string
          job_type: string
          modality: string
          occupation_code: string | null
          required_skills: string[]
          salary_range: string | null
          scope_id: string | null
          seniority: string
          state: string | null
          status: Database["public"]["Enums"]["job_status"]
          title: string
        }
        ComputedFields: never
        Insert: {
          area?: string
          city?: string | null
          company_id: string
          contract_type?: string
          created_at?: string
          culture_fit?: string | null
          description?: string
          desired_skills?: string[]
          id?: string
          job_type?: string
          modality?: string
          occupation_code?: string | null
          required_skills?: string[]
          salary_range?: string | null
          scope_id?: string | null
          seniority?: string
          state?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          title: string
        }
        Update: {
          area?: string
          city?: string | null
          company_id?: string
          contract_type?: string
          created_at?: string
          culture_fit?: string | null
          description?: string
          desired_skills?: string[]
          id?: string
          job_type?: string
          modality?: string
          occupation_code?: string | null
          required_skills?: string[]
          salary_range?: string | null
          scope_id?: string | null
          seniority?: string
          state?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_occupation_code_fkey"
            columns: ["occupation_code"]
            isOneToOne: false
            referencedRelation: "cat_occupations"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "jobs_scope_id_fkey"
            columns: ["scope_id"]
            isOneToOne: false
            referencedRelation: "organization_scopes"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_profiles: {
        Row: {
          classroom: string | null
          course_name: string | null
          education_level: string | null
          employer_name: string | null
          grace_until: string | null
          institution_id: string | null
          institution_name: string | null
          level: number
          matching_enabled: boolean
          migrated_notice_for: string | null
          profile_role: Database["public"]["Enums"]["profile_role"]
          registration_number: string | null
          school_year: string | null
          scope_id: string | null
          seeks_job: boolean
          semester: string | null
          target_area: string | null
          target_position: string | null
          user_id: string
          warned_for: string | null
          works: boolean
          xp: number
        }
        ComputedFields: never
        Insert: {
          classroom?: string | null
          course_name?: string | null
          education_level?: string | null
          employer_name?: string | null
          grace_until?: string | null
          institution_id?: string | null
          institution_name?: string | null
          level?: number
          matching_enabled?: boolean
          migrated_notice_for?: string | null
          profile_role: Database["public"]["Enums"]["profile_role"]
          registration_number?: string | null
          school_year?: string | null
          scope_id?: string | null
          seeks_job?: boolean
          semester?: string | null
          target_area?: string | null
          target_position?: string | null
          user_id: string
          warned_for?: string | null
          works?: boolean
          xp?: number
        }
        Update: {
          classroom?: string | null
          course_name?: string | null
          education_level?: string | null
          employer_name?: string | null
          grace_until?: string | null
          institution_id?: string | null
          institution_name?: string | null
          level?: number
          matching_enabled?: boolean
          migrated_notice_for?: string | null
          profile_role?: Database["public"]["Enums"]["profile_role"]
          registration_number?: string | null
          school_year?: string | null
          scope_id?: string | null
          seeks_job?: boolean
          semester?: string | null
          target_area?: string | null
          target_position?: string | null
          user_id?: string
          warned_for?: string | null
          works?: boolean
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "learner_profiles_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_profiles_scope_id_fkey"
            columns: ["scope_id"]
            isOneToOne: false
            referencedRelation: "organization_scopes"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_competencies: {
        Row: {
          competency_code: string
          declared_at: string
          declared_by: string | null
          is_principal: boolean
          lesson_id: string
          level: string
        }
        ComputedFields: never
        Insert: {
          competency_code: string
          declared_at?: string
          declared_by?: string | null
          is_principal?: boolean
          lesson_id: string
          level: string
        }
        Update: {
          competency_code?: string
          declared_at?: string
          declared_by?: string | null
          is_principal?: boolean
          lesson_id?: string
          level?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_competencies_competency_code_fkey"
            columns: ["competency_code"]
            isOneToOne: false
            referencedRelation: "cat_competencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "lesson_competencies_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_views: {
        Row: {
          created_at: string
          id: string
          lesson_id: string
          profile_role: Database["public"]["Enums"]["profile_role"]
          seconds_watched: number
          user_id: string
          viewed_on: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lesson_id: string
          profile_role: Database["public"]["Enums"]["profile_role"]
          seconds_watched: number
          user_id: string
          viewed_on?: string
        }
        Update: {
          created_at?: string
          id?: string
          lesson_id?: string
          profile_role?: Database["public"]["Enums"]["profile_role"]
          seconds_watched?: number
          user_id?: string
          viewed_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_views_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          course_id: string
          duration_min: number
          duration_seconds: number | null
          id: string
          module_id: string | null
          position: number
          title: string
          transcript: string | null
          video_path: string | null
        }
        ComputedFields: never
        Insert: {
          course_id: string
          duration_min?: number
          duration_seconds?: number | null
          id?: string
          module_id?: string | null
          position?: number
          title: string
          transcript?: string | null
          video_path?: string | null
        }
        Update: {
          course_id?: string
          duration_min?: number
          duration_seconds?: number | null
          id?: string
          module_id?: string | null
          position?: number
          title?: string
          transcript?: string | null
          video_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lessons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          accepted_at: string | null
          created_at: string
          id: string
          job_id: string
          matched_skills: string[]
          profile_role: Database["public"]["Enums"]["profile_role"]
          reasons: string[]
          registration_link: string | null
          review_status: string
          score: number
          status: Database["public"]["Enums"]["match_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          job_id: string
          matched_skills?: string[]
          profile_role?: Database["public"]["Enums"]["profile_role"]
          reasons?: string[]
          registration_link?: string | null
          review_status?: string
          score?: number
          status?: Database["public"]["Enums"]["match_status"]
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          job_id?: string
          matched_skills?: string[]
          profile_role?: Database["public"]["Enums"]["profile_role"]
          reasons?: string[]
          registration_link?: string | null
          review_status?: string
          score?: number
          status?: Database["public"]["Enums"]["match_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "matches_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      module_assessments: {
        Row: {
          id: string
          minimum_score: number
          module_id: string
          questions: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: string
          minimum_score?: number
          module_id: string
          questions: NonNullable<Json>
        }
        Update: {
          id?: string
          minimum_score?: number
          module_id?: string
          questions?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "module_assessments_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: true
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      module_competencies: {
        Row: {
          competency_code: string
          derived_at: string
          is_principal: boolean
          module_id: string
          principal_in: number
          weight: number
        }
        ComputedFields: never
        Insert: {
          competency_code: string
          derived_at?: string
          is_principal?: boolean
          module_id: string
          principal_in?: number
          weight: number
        }
        Update: {
          competency_code?: string
          derived_at?: string
          is_principal?: boolean
          module_id?: string
          principal_in?: number
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "module_competencies_competency_code_fkey"
            columns: ["competency_code"]
            isOneToOne: false
            referencedRelation: "cat_competencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "module_competencies_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      module_exposures: {
        Row: {
          day: string
          module_id: string
          shown: number
        }
        ComputedFields: never
        Insert: {
          day: string
          module_id: string
          shown?: number
        }
        Update: {
          day?: string
          module_id?: string
          shown?: number
        }
        Relationships: [
          {
            foreignKeyName: "module_exposures_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      module_rankings: {
        Row: {
          av: number
          completed: number
          day: string
          module_id: string
          params: NonNullable<Json>
          rank: number | null
          ratings: number
          revisited: number
          rv: number
          score: number
          started: number
          state: string
          theme: string
          tx: number
        }
        ComputedFields: never
        Insert: {
          av: number
          completed: number
          day: string
          module_id: string
          params: NonNullable<Json>
          rank?: number | null
          ratings: number
          revisited: number
          rv: number
          score: number
          started: number
          state: string
          theme: string
          tx: number
        }
        Update: {
          av?: number
          completed?: number
          day?: string
          module_id?: string
          params?: NonNullable<Json>
          rank?: number | null
          ratings?: number
          revisited?: number
          rv?: number
          score?: number
          started?: number
          state?: string
          theme?: string
          tx?: number
        }
        Relationships: [
          {
            foreignKeyName: "module_rankings_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      module_ratings: {
        Row: {
          created_at: string
          id: string
          module_id: string
          q1: number
          q2: number
          q3: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          module_id: string
          q1: number
          q2: number
          q3: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          module_id?: string
          q1?: number
          q2?: number
          q3?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "module_ratings_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      module_revisits: {
        Row: {
          first_revisit_at: string
          module_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          first_revisit_at?: string
          module_id: string
          user_id: string
        }
        Update: {
          first_revisit_at?: string
          module_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "module_revisits_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_funds: {
        Row: {
          closed_at: string
          details: Json | null
          ies_fund_cents: number
          integrity_check: boolean
          month: string
          params: Json | null
          received_cents: number | null
          refunds_cents: number | null
          teacher_fund_cents: number
          total_revenue_cents: number
          weights: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          closed_at?: string
          details?: Json | null
          ies_fund_cents: number
          integrity_check?: boolean
          month: string
          params?: Json | null
          received_cents?: number | null
          refunds_cents?: number | null
          teacher_fund_cents: number
          total_revenue_cents: number
          weights: NonNullable<Json>
        }
        Update: {
          closed_at?: string
          details?: Json | null
          ies_fund_cents?: number
          integrity_check?: boolean
          month?: string
          params?: Json | null
          received_cents?: number | null
          refunds_cents?: number | null
          teacher_fund_cents?: number
          total_revenue_cents?: number
          weights?: NonNullable<Json>
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          profile_role: Database["public"]["Enums"]["profile_role"] | null
          read: boolean
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          profile_role?: Database["public"]["Enums"]["profile_role"] | null
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          profile_role?: Database["public"]["Enums"]["profile_role"] | null
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      organization_memberships: {
        Row: {
          created_at: string
          created_by: string
          email: string
          full_name: string
          function_title: string
          id: string
          last_access_at: string | null
          organization_id: string
          organization_type: string
          permissions: string[]
          scope_ids: string[]
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          email: string
          full_name: string
          function_title?: string
          id?: string
          last_access_at?: string | null
          organization_id: string
          organization_type: string
          permissions?: string[]
          scope_ids?: string[]
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          email?: string
          full_name?: string
          function_title?: string
          id?: string
          last_access_at?: string | null
          organization_id?: string
          organization_type?: string
          permissions?: string[]
          scope_ids?: string[]
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      organization_scopes: {
        Row: {
          created_at: string
          id: string
          kind: string
          name: string
          organization_id: string
          organization_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          name: string
          organization_id: string
          organization_type: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          name?: string
          organization_id?: string
          organization_type?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_cents: number
          appropriation_months: number
          created_at: string
          description: string
          id: string
          kind: string
          method: string
          paid_at: string | null
          reference: string | null
          refunded_at: string | null
          status: string
          subscription_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          appropriation_months?: number
          created_at?: string
          description?: string
          id?: string
          kind?: string
          method?: string
          paid_at?: string | null
          reference?: string | null
          refunded_at?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_cents?: number
          appropriation_months?: number
          created_at?: string
          description?: string
          id?: string
          kind?: string
          method?: string
          paid_at?: string | null
          reference?: string | null
          refunded_at?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_accounts: {
        Row: {
          account: string
          bank_code: string
          branch: string
          holder_name: string
          owner_id: string
          owner_type: string
          pix_key: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account: string
          bank_code: string
          branch: string
          holder_name: string
          owner_id: string
          owner_type: string
          pix_key?: string | null
          updated_at?: string
        }
        Update: {
          account?: string
          bank_code?: string
          branch?: string
          holder_name?: string
          owner_id?: string
          owner_type?: string
          pix_key?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      plans: {
        Row: {
          active: boolean
          audience: Database["public"]["Enums"]["profile_role"]
          code: string
          created_at: string
          description: string
          features: string[]
          highlight: boolean
          id: string
          name: string
          position: number
          price_month_cents: number
          price_year_cents: number
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          audience: Database["public"]["Enums"]["profile_role"]
          code: string
          created_at?: string
          description?: string
          features?: string[]
          highlight?: boolean
          id?: string
          name: string
          position?: number
          price_month_cents?: number
          price_year_cents?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          audience?: Database["public"]["Enums"]["profile_role"]
          code?: string
          created_at?: string
          description?: string
          features?: string[]
          highlight?: boolean
          id?: string
          name?: string
          position?: number
          price_month_cents?: number
          price_year_cents?: number
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          id: boolean
          student_grace_days: number
          student_warning_days: number
          test_profile_switch_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          student_grace_days?: number
          student_warning_days?: number
          test_profile_switch_enabled?: boolean
          updated_at?: string
        }
        Update: {
          id?: boolean
          student_grace_days?: number
          student_warning_days?: number
          test_profile_switch_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      profile_tests: {
        Row: {
          questions: NonNullable<Json>
          test_type: string
          title: string
        }
        ComputedFields: never
        Insert: {
          questions: NonNullable<Json>
          test_type: string
          title: string
        }
        Update: {
          questions?: NonNullable<Json>
          test_type?: string
          title?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          campus_code: string | null
          catalog_area: string | null
          company_id: string | null
          course_code: string | null
          created_at: string
          current_position: string | null
          education_level: string | null
          email: string | null
          full_name: string
          id: string
          institution_id: string | null
          level: number
          matching_enabled: boolean
          occupation_code: string | null
          plan: string
          registration_completed_at: string | null
          role: Database["public"]["Enums"]["profile_role"] | null
          school_inep_code: string | null
          streak: number
          target_occupation_code: string | null
          target_position: string | null
          updated_at: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          campus_code?: string | null
          catalog_area?: string | null
          company_id?: string | null
          course_code?: string | null
          created_at?: string
          current_position?: string | null
          education_level?: string | null
          email?: string | null
          full_name?: string
          id: string
          institution_id?: string | null
          level?: number
          matching_enabled?: boolean
          occupation_code?: string | null
          plan?: string
          registration_completed_at?: string | null
          role?: Database["public"]["Enums"]["profile_role"] | null
          school_inep_code?: string | null
          streak?: number
          target_occupation_code?: string | null
          target_position?: string | null
          updated_at?: string
          xp?: number
        }
        Update: {
          avatar_url?: string | null
          campus_code?: string | null
          catalog_area?: string | null
          company_id?: string | null
          course_code?: string | null
          created_at?: string
          current_position?: string | null
          education_level?: string | null
          email?: string | null
          full_name?: string
          id?: string
          institution_id?: string | null
          level?: number
          matching_enabled?: boolean
          occupation_code?: string | null
          plan?: string
          registration_completed_at?: string | null
          role?: Database["public"]["Enums"]["profile_role"] | null
          school_inep_code?: string | null
          streak?: number
          target_occupation_code?: string | null
          target_position?: string | null
          updated_at?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "profiles_campus_code_fkey"
            columns: ["campus_code"]
            isOneToOne: false
            referencedRelation: "cat_ies_campus"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_course_code_fkey"
            columns: ["course_code"]
            isOneToOne: false
            referencedRelation: "cat_courses"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "profiles_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_occupation_code_fkey"
            columns: ["occupation_code"]
            isOneToOne: false
            referencedRelation: "cat_occupations"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "profiles_school_inep_code_fkey"
            columns: ["school_inep_code"]
            isOneToOne: false
            referencedRelation: "cat_schools"
            referencedColumns: ["inep_code"]
          },
          {
            foreignKeyName: "profiles_target_occupation_code_fkey"
            columns: ["target_occupation_code"]
            isOneToOne: false
            referencedRelation: "cat_occupations"
            referencedColumns: ["code"]
          },
        ]
      }
      ranking_params: {
        Row: {
          dias_carencia_revisita: number
          dias_estreia: number
          dias_revisita: number
          fracao_rodizio: number
          id: boolean
          janela_sinais: number
          max_estreias: number
          min_avaliacoes: number
          peso_avaliacao: number
          peso_conclusao: number
          peso_revisitacao: number
        }
        ComputedFields: never
        Insert: {
          dias_carencia_revisita?: number
          dias_estreia?: number
          dias_revisita?: number
          fracao_rodizio?: number
          id?: boolean
          janela_sinais?: number
          max_estreias?: number
          min_avaliacoes?: number
          peso_avaliacao?: number
          peso_conclusao?: number
          peso_revisitacao?: number
        }
        Update: {
          dias_carencia_revisita?: number
          dias_estreia?: number
          dias_revisita?: number
          fracao_rodizio?: number
          id?: boolean
          janela_sinais?: number
          max_estreias?: number
          min_avaliacoes?: number
          peso_avaliacao?: number
          peso_conclusao?: number
          peso_revisitacao?: number
        }
        Relationships: []
      }
      registration_steps: {
        Row: {
          answers: NonNullable<Json>
          completed: boolean
          role: Database["public"]["Enums"]["profile_role"] | null
          step: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          completed?: boolean
          role?: Database["public"]["Enums"]["profile_role"] | null
          step?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          completed?: boolean
          role?: Database["public"]["Enums"]["profile_role"] | null
          step?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      skills: {
        Row: {
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          slug: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      student_import_batches: {
        Row: {
          accepted: number
          created_at: string
          created_by: string
          filename: string | null
          id: string
          institution_id: string
          rejected: number
        }
        ComputedFields: never
        Insert: {
          accepted?: number
          created_at?: string
          created_by: string
          filename?: string | null
          id?: string
          institution_id: string
          rejected?: number
        }
        Update: {
          accepted?: number
          created_at?: string
          created_by?: string
          filename?: string | null
          id?: string
          institution_id?: string
          rejected?: number
        }
        Relationships: [
          {
            foreignKeyName: "student_import_batches_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      student_invites: {
        Row: {
          batch_id: string
          claimed_at: string | null
          claimed_by: string | null
          classroom: string | null
          course_name: string | null
          created_at: string
          created_by: string
          education_level: string
          email: string
          full_name: string
          id: string
          institution_id: string
          registration_number: string | null
          school_year: string | null
          scope_id: string | null
          semester: string | null
          status: string
          valid_until: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          claimed_at?: string | null
          claimed_by?: string | null
          classroom?: string | null
          course_name?: string | null
          created_at?: string
          created_by: string
          education_level: string
          email: string
          full_name: string
          id?: string
          institution_id: string
          registration_number?: string | null
          school_year?: string | null
          scope_id?: string | null
          semester?: string | null
          status?: string
          valid_until: string
        }
        Update: {
          batch_id?: string
          claimed_at?: string | null
          claimed_by?: string | null
          classroom?: string | null
          course_name?: string | null
          created_at?: string
          created_by?: string
          education_level?: string
          email?: string
          full_name?: string
          id?: string
          institution_id?: string
          registration_number?: string | null
          school_year?: string | null
          scope_id?: string | null
          semester?: string | null
          status?: string
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_invites_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "student_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_invites_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_invites_scope_id_fkey"
            columns: ["scope_id"]
            isOneToOne: false
            referencedRelation: "organization_scopes"
            referencedColumns: ["id"]
          },
        ]
      }
      student_verifications: {
        Row: {
          file_path: string | null
          id: string
          institution_id: string | null
          invite_id: string | null
          rejection_reason: string | null
          scope_id: string | null
          source: string
          status: string
          submitted_at: string
          user_id: string
          valid_until: string | null
          validated_at: string | null
          validated_by: string | null
        }
        ComputedFields: never
        Insert: {
          file_path?: string | null
          id?: string
          institution_id?: string | null
          invite_id?: string | null
          rejection_reason?: string | null
          scope_id?: string | null
          source?: string
          status?: string
          submitted_at?: string
          user_id: string
          valid_until?: string | null
          validated_at?: string | null
          validated_by?: string | null
        }
        Update: {
          file_path?: string | null
          id?: string
          institution_id?: string | null
          invite_id?: string | null
          rejection_reason?: string | null
          scope_id?: string | null
          source?: string
          status?: string
          submitted_at?: string
          user_id?: string
          valid_until?: string | null
          validated_at?: string | null
          validated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_verifications_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_verifications_scope_id_fkey"
            columns: ["scope_id"]
            isOneToOne: false
            referencedRelation: "organization_scopes"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          amount_cents: number
          company_id: string | null
          created_at: string
          current_period_end: string | null
          cycle: string
          id: string
          institution_id: string | null
          pending_effective_at: string | null
          pending_plan_id: string | null
          plan_id: string | null
          seats: number
          started_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          company_id?: string | null
          created_at?: string
          current_period_end?: string | null
          cycle?: string
          id?: string
          institution_id?: string | null
          pending_effective_at?: string | null
          pending_plan_id?: string | null
          plan_id?: string | null
          seats?: number
          started_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          company_id?: string | null
          created_at?: string
          current_period_end?: string | null
          cycle?: string
          id?: string
          institution_id?: string | null
          pending_effective_at?: string | null
          pending_plan_id?: string | null
          plan_id?: string | null
          seats?: number
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_pending_plan_id_fkey"
            columns: ["pending_plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      test_profile_access: {
        Row: {
          company_id: string | null
          created_at: string
          institution_id: string | null
          role: Database["public"]["Enums"]["profile_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          institution_id?: string | null
          role: Database["public"]["Enums"]["profile_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          institution_id?: string | null
          role?: Database["public"]["Enums"]["profile_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_profile_access_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_profile_access_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_competencies: {
        Row: {
          acquired_at: string
          id: string
          level: number
          origin: string
          profile_role: Database["public"]["Enums"]["profile_role"]
          skill_id: string
          user_id: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          id?: string
          level?: number
          origin: string
          profile_role: Database["public"]["Enums"]["profile_role"]
          skill_id: string
          user_id: string
          verified?: boolean
        }
        Update: {
          acquired_at?: string
          id?: string
          level?: number
          origin?: string
          profile_role?: Database["public"]["Enums"]["profile_role"]
          skill_id?: string
          user_id?: string
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "user_competencies_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      user_competency_level: {
        Row: {
          best_score: number | null
          competency_code: string
          level: string
          minutes: number
          origin: string | null
          tested: boolean
          updated_at: string
          user_id: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          best_score?: number | null
          competency_code: string
          level: string
          minutes?: number
          origin?: string | null
          tested?: boolean
          updated_at?: string
          user_id: string
          verified?: boolean
        }
        Update: {
          best_score?: number | null
          competency_code?: string
          level?: string
          minutes?: number
          origin?: string | null
          tested?: boolean
          updated_at?: string
          user_id?: string
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "user_competency_level_competency_code_fkey"
            columns: ["competency_code"]
            isOneToOne: false
            referencedRelation: "cat_competencies"
            referencedColumns: ["code"]
          },
        ]
      }
      user_destinations: {
        Row: {
          code: string
          created_at: string
          is_primary: boolean
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          is_primary?: boolean
          kind: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          is_primary?: boolean
          kind?: string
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
      watch_segments: {
        Row: {
          completed: boolean
          lesson_id: string
          segments: unknown[]
          updated_at: string
          user_id: string
          watched_seconds: number
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          lesson_id: string
          segments?: unknown[]
          updated_at?: string
          user_id: string
          watched_seconds?: number
        }
        Update: {
          completed?: boolean
          lesson_id?: string
          segments?: unknown[]
          updated_at?: string
          user_id?: string
          watched_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "watch_segments_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accepted_candidate_profiles: {
        Args: { _company: string }
        Returns: {
          email: string
          full_name: string
          match_id: string
          skills: string[]
        }[]
      }
      accrue_lesson_competencies: {
        Args: { _lesson: string; _user: string }
        Returns: undefined
      }
      activate_organization: {
        Args: { _id: string; _type: string }
        Returns: undefined
      }
      admin_register_professor: { Args: { _email: string }; Returns: string }
      admin_run_student_lifecycle: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      all_lessons_of_competency_done: {
        Args: { _code: string; _user: string }
        Returns: boolean
      }
      apply_academic_extraction: {
        Args: { _doc: string; _skills: string[] }
        Returns: number
      }
      author_assessment: { Args: { _module: string }; Returns: Json }
      author_course_content: { Args: { _course: string }; Returns: Json }
      author_metrics: {
        Args: { _month?: string }
        Returns: {
          approved_minutes: number
          audience: number
          completion: number
          course_id: string
          eligible_minutes: number
          estimated_cents: number
          fund_type: string
          owner_id: string
          production: number
          score: number
          title: string
        }[]
      }
      calculate_author_fund: {
        Args: { _month: string }
        Returns: {
          approved_minutes: number
          audience: number
          completion: number
          course_id: string
          eligible_minutes: number
          estimated_cents: number
          fund_type: string
          owner_id: string
          production: number
          score: number
          title: string
        }[]
      }
      can_manage_membership: {
        Args: {
          _id: string
          _permissions: string[]
          _scopes: string[]
          _type: string
        }
        Returns: boolean
      }
      can_submit_declaration: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_validate_student: {
        Args: { _institution: string; _scope?: string }
        Returns: boolean
      }
      cat_key: { Args: { _value: string }; Returns: string }
      catalog_areas: {
        Args: Record<PropertyKey, never>
        Returns: {
          catalog_area: string
          competencies: number
        }[]
      }
      catalog_coverage: {
        Args: Record<PropertyKey, never>
        Returns: {
          catalog_area: string
          competency_code: string
          destinations: number
          lessons: number
          modules: number
          name: string
        }[]
      }
      catalog_search: {
        Args: { _kind?: string; _limit?: number; _term: string }
        Returns: {
          code: string
          extra: string
          kind: string
          match_type: string
          name: string
        }[]
      }
      claim_student_invites: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      close_month: { Args: { _month: string }; Returns: undefined }
      company_billing: { Args: { _company: string }; Returns: Json }
      company_report: { Args: { _company: string }; Returns: Json }
      company_update_match: {
        Args: { _link?: string; _match: string; _status: string }
        Returns: undefined
      }
      competency_percent: {
        Args: {
          _kind: string
          _level: string
          _minutes: number
          _score: number
        }
        Returns: number
      }
      configure_profile: {
        Args: {
          _details: Json
          _role: Database["public"]["Enums"]["profile_role"]
        }
        Returns: undefined
      }
      course_action: {
        Args: { _action: string; _course: string }
        Returns: undefined
      }
      create_catalog_matches: { Args: { _job: string }; Returns: number }
      create_matches: {
        Args: { _job?: string; _user?: string }
        Returns: number
      }
      current_profile_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["profile_role"]
      }
      derive_module_competencies: { Args: { _module: string }; Returns: number }
      destination_weights: {
        Args: { _code: string; _kind: string }
        Returns: {
          competency_code: string
          weight: number
        }[]
      }
      employee_competencies: {
        Args: { _company: string }
        Returns: {
          employee_id: string
          skill: string
        }[]
      }
      expire_student_verifications: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fund_creators: {
        Args: { _month: string }
        Returns: {
          approved_minutes: number
          certificates: number
          eligible_equal: boolean
          fund_type: string
          minutes: number
          new_minutes: number
          owner_id: string
          students: number
        }[]
      }
      fund_pools: {
        Args: { _month: string }
        Returns: {
          bonus_cents: number
          carry_bonus_cents: number
          carry_equal_cents: number
          carry_performance_cents: number
          eligible_count: number
          equal_cents: number
          fund_type: string
          performance_cents: number
          revenue_cents: number
          total_minutes: number
          total_quotas: number
        }[]
      }
      fund_rates: {
        Args: { _kind: string }
        Returns: {
          bonus: number
          equal: number
          performance: number
        }[]
      }
      fund_revenue_parts: {
        Args: { _month: string }
        Returns: {
          received_cents: number
          refunds_cents: number
          revenue_cents: number
        }[]
      }
      fund_statement: {
        Args: { _month: string }
        Returns: {
          alerts: string[]
          approved_minutes: number
          bonus_cents: number
          certificates: number
          equal_cents: number
          fund_type: string
          gross_cents: number
          minutes: number
          owner_id: string
          performance_cents: number
          quotas: number
          share: number
          students: number
        }[]
      }
      generate_job_matches: { Args: { _job: string }; Returns: number }
      get_assessment: { Args: { _module: string }; Returns: Json }
      get_profile_test: { Args: { _type: string }; Returns: Json }
      grant_course_competencies: {
        Args: {
          _course: string
          _role: Database["public"]["Enums"]["profile_role"]
          _user: string
        }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      ies_aggregate_report: { Args: { _institution: string }; Returns: Json }
      ies_competency_report: {
        Args: { _campus: string }
        Returns: {
          average_percent: number
          competency_code: string
          name: string
          students: number
        }[]
      }
      ies_link_teacher: {
        Args: { _email: string; _institution: string }
        Returns: string
      }
      ies_list_courses: {
        Args: { _institution: string }
        Returns: {
          course_id: string
          enrollments: number
          hours: number
          modules: number
          scope_id: string
          scope_name: string
          status: string
          title: string
        }[]
      }
      ies_list_teachers: {
        Args: { _institution: string }
        Returns: {
          email: string
          full_name: string
          link_id: string
          linked_at: string
          status: string
        }[]
      }
      ies_report_scopes: { Args: { _institution: string }; Returns: string[] }
      ies_set_course_scope: {
        Args: { _course: string; _scope: string }
        Returns: undefined
      }
      ies_suppress: {
        Args: { _k?: number; _partition?: boolean; _rows: Json }
        Returns: Json
      }
      ies_unlink_teacher: { Args: { _link: string }; Returns: undefined }
      import_student_invites: {
        Args: {
          _confirm?: boolean
          _filename?: string
          _institution: string
          _rows: Json
        }
        Returns: Json
      }
      institution_indicators: {
        Args: { _institution_id: string }
        Returns: {
          completion: number
          enrollments: number
          hours: number
          students: number
        }[]
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_upgrade_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      lesson_level_to_board: { Args: { _level: string }; Returns: string }
      lesson_minutes: {
        Args: { _from: string; _to: string }
        Returns: {
          lesson_id: string
          minutes: number
        }[]
      }
      list_theme: {
        Args: { _limit?: number; _theme: string }
        Returns: {
          course_id: string
          module_id: string
          ordem: number
          reason: string
          section: string
          slug: string
          state: string
          title: string
        }[]
      }
      manage_company: {
        Args: { _action: string; _company: string; _payload: Json }
        Returns: string
      }
      manage_organization_access: {
        Args: { _action: string; _id: string; _payload: Json; _type: string }
        Returns: string
      }
      mark_author_payment: {
        Args: { _id: string; _reference: string }
        Returns: undefined
      }
      migrate_learner_role: {
        Args: {
          _from: Database["public"]["Enums"]["profile_role"]
          _to: Database["public"]["Enums"]["profile_role"]
          _user: string
        }
        Returns: undefined
      }
      module_exam_status: { Args: { _module: string }; Returns: Json }
      module_progress: {
        Args: { _module: string; _user: string }
        Returns: number
      }
      module_rating_questions: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      module_theme: { Args: { _module: string }; Returns: string }
      module_workload_hours: { Args: { _module: string }; Returns: number }
      my_competencies: {
        Args: Record<PropertyKey, never>
        Returns: {
          acquired_at: string
          level: number
          name: string
          origin: string
          skill_id: string
          verified: boolean
        }[]
      }
      my_competency_board: {
        Args: Record<PropertyKey, never>
        Returns: {
          competency_code: string
          kind: string
          level: string
          name: string
          origin: string
          pending_test: boolean
          percent: number
          state: string
        }[]
      }
      my_destination_scores: {
        Args: { _code: string; _kind: string }
        Returns: {
          adherence: number
          propensity: number
          verified_count: number
        }[]
      }
      normalize_education_level: { Args: { _value: string }; Returns: string }
      normalize_text: { Args: { _value: string }; Returns: string }
      open_track: {
        Args: { _code: string; _kind: string }
        Returns: {
          competency_code: string
          modules: Json
          name: string
          percent: number
          state: string
          weight: number
          weight_label: string
        }[]
      }
      organization_access: {
        Args: { _id: string; _type: string }
        Returns: Json
      }
      organization_access_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          name: string
          organization_id: string
          organization_type: string
        }[]
      }
      organization_member: {
        Args: { _id: string; _type: string }
        Returns: boolean
      }
      organization_owner: {
        Args: { _id: string; _type: string }
        Returns: string
      }
      organization_permission: {
        Args: {
          _id: string
          _permission: string
          _scope?: string
          _type: string
        }
        Returns: boolean
      }
      owns_company: { Args: { _company_id: string }; Returns: boolean }
      owns_job: { Args: { _job_id: string }; Returns: boolean }
      profile_test_status: { Args: { _type: string }; Returns: Json }
      recompute_module_ranking: { Args: { _day?: string }; Returns: number }
      record_lesson_view: {
        Args: { _lesson: string; _seconds: number }
        Returns: undefined
      }
      record_module_access: { Args: { _module: string }; Returns: boolean }
      record_watch_segment: {
        Args: { _from: number; _lesson: string; _to: number }
        Returns: number
      }
      reference_minutes: {
        Args: { _kind: string; _level: string }
        Returns: number
      }
      refresh_competency_verification: {
        Args: { _user: string }
        Returns: undefined
      }
      regenerate_destination_competencies: {
        Args: Record<PropertyKey, never>
        Returns: {
          courses: number
          occupations: number
        }[]
      }
      register_academic_document: { Args: { _path: string }; Returns: string }
      register_author_adjustment: {
        Args: {
          _cents: number
          _fund_type: string
          _owner: string
          _reason: string
        }
        Returns: number
      }
      release_author_payment: {
        Args: { _id: string; _note: string }
        Returns: undefined
      }
      resolve_institution_scope: {
        Args: { _course: string; _institution: string }
        Returns: string
      }
      respond_match: {
        Args: { _accept: boolean; _match: string }
        Returns: undefined
      }
      run_student_lifecycle: { Args: Record<PropertyKey, never>; Returns: Json }
      save_course_content: {
        Args: { _course: string; _payload: Json }
        Returns: string
      }
      save_payout_account: { Args: { _payload: Json }; Returns: undefined }
      save_registration: { Args: { _payload: Json }; Returns: Json }
      search_campus: {
        Args: { _limit?: number; _state?: string; _term: string }
        Returns: {
          city: string
          code: string
          ies_code: string
          ies_name: string
          name: string
          state: string
        }[]
      }
      search_institutions: {
        Args: { _query: string }
        Returns: {
          city: string
          id: string
          name: string
          state: string
        }[]
      }
      search_schools: {
        Args: { _limit?: number; _state?: string; _term: string }
        Returns: {
          city: string
          dependency: string
          inep_code: string
          name: string
          state: string
        }[]
      }
      seed_job_competencies: { Args: { _job: string }; Returns: number }
      set_matching: { Args: { _enabled: boolean }; Returns: undefined }
      student_deadline: { Args: { _user: string }; Returns: string }
      student_status: { Args: Record<PropertyKey, never>; Returns: Json }
      submit_assessment: {
        Args: { _answers: Json; _module: string }
        Returns: Json
      }
      submit_module_rating: {
        Args: { _answers: number[]; _module: string }
        Returns: undefined
      }
      submit_profile_test: {
        Args: { _answers: Json; _type: string }
        Returns: Json
      }
      submit_student_verification: { Args: { _file: string }; Returns: string }
      suggest_competencies: {
        Args: { _already?: string[]; _catalog_area?: string; _text: string }
        Returns: {
          competency_code: string
          distinct_terms: number
          evidence: string[]
          name: string
          score: number
        }[]
      }
      suggest_destinations: {
        Args: { _kind?: string; _limit?: number }
        Returns: {
          adherence: number
          code: string
          kind: string
          name: string
          propensity: number
        }[]
      }
      suggest_lesson_competencies: {
        Args: { _lesson: string }
        Returns: {
          competency_code: string
          distinct_terms: number
          evidence: string[]
          name: string
          score: number
        }[]
      }
      switch_test_profile: {
        Args: { _role: Database["public"]["Enums"]["profile_role"] }
        Returns: undefined
      }
      teacher_dashboard: { Args: { _month?: string }; Returns: Json }
      test_switch_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      unaccent_fallback: { Args: { _value: string }; Returns: string }
      validate_student_verification: {
        Args: {
          _approved: boolean
          _id: string
          _reason: string
          _until: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "staff"
      job_status: "aberta" | "encerrada"
      match_status: "sugerida" | "aceita" | "ignorada"
      profile_role:
        | "estudante"
        | "geral"
        | "colaborador"
        | "professor"
        | "ies"
        | "empresa"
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
      app_role: ["admin", "staff"],
      job_status: ["aberta", "encerrada"],
      match_status: ["sugerida", "aceita", "ignorada"],
      profile_role: [
        "estudante",
        "geral",
        "colaborador",
        "professor",
        "ies",
        "empresa",
      ],
    },
  },
} as const
