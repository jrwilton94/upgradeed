export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      academic_documents: {
        Row: {
          created_at: string;
          extracted_skills: string[];
          file_path: string;
          id: string;
          profile_role: Database["public"]["Enums"]["profile_role"];
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          extracted_skills?: string[];
          file_path: string;
          id?: string;
          profile_role: Database["public"]["Enums"]["profile_role"];
          status?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          extracted_skills?: string[];
          file_path?: string;
          id?: string;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      activity_logs: {
        Row: {
          action: string;
          created_at: string;
          entity: string | null;
          id: string;
          meta: NonNullable<Json>;
          organization_id: string | null;
          organization_type: string | null;
          scope_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          entity?: string | null;
          id?: string;
          meta?: NonNullable<Json>;
          organization_id?: string | null;
          organization_type?: string | null;
          scope_id?: string | null;
          user_id: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          entity?: string | null;
          id?: string;
          meta?: NonNullable<Json>;
          organization_id?: string | null;
          organization_type?: string | null;
          scope_id?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      assessment_attempts: {
        Row: {
          created_at: string;
          id: string;
          module_id: string;
          passed: boolean;
          profile_role: Database["public"]["Enums"]["profile_role"];
          score: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          module_id: string;
          passed: boolean;
          profile_role: Database["public"]["Enums"]["profile_role"];
          score: number;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          module_id?: string;
          passed?: boolean;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          score?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_attempts_module_id_fkey";
            columns: ["module_id"];
            isOneToOne: false;
            referencedRelation: "course_modules";
            referencedColumns: ["id"];
          },
        ];
      };
      author_scores: {
        Row: {
          amount_cents: number;
          audience: number;
          completion: number;
          final_score: number;
          fund_type: string;
          id: string;
          month: string;
          owner_id: string;
          payment_status: string;
          production: number;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          audience: number;
          completion: number;
          final_score: number;
          fund_type: string;
          id?: string;
          month: string;
          owner_id: string;
          payment_status?: string;
          production: number;
        };
        Update: {
          amount_cents?: number;
          audience?: number;
          completion?: number;
          final_score?: number;
          fund_type?: string;
          id?: string;
          month?: string;
          owner_id?: string;
          payment_status?: string;
          production?: number;
        };
        Relationships: [
          {
            foreignKeyName: "author_scores_month_fkey";
            columns: ["month"];
            isOneToOne: false;
            referencedRelation: "monthly_funds";
            referencedColumns: ["month"];
          },
        ];
      };
      behavioral_tests: {
        Row: {
          id: string;
          profile_label: string | null;
          profile_role: Database["public"]["Enums"]["profile_role"];
          result: NonNullable<Json>;
          taken_at: string;
          test_type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          profile_label?: string | null;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          result?: NonNullable<Json>;
          taken_at?: string;
          test_type?: string;
          user_id: string;
        };
        Update: {
          id?: string;
          profile_label?: string | null;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          result?: NonNullable<Json>;
          taken_at?: string;
          test_type?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          icon: string;
          id: string;
          name: string;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          icon?: string;
          id?: string;
          name: string;
          slug: string;
        };
        Update: {
          icon?: string;
          id?: string;
          name?: string;
          slug?: string;
        };
        Relationships: [];
      };
      certificates: {
        Row: {
          assessment_id: string | null;
          code: string;
          complementary: boolean;
          course_id: string;
          hours: number;
          id: string;
          issued_at: string;
          kind: string;
          legacy: boolean;
          module_id: string | null;
          profile_role: Database["public"]["Enums"]["profile_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          assessment_id?: string | null;
          code?: string;
          complementary?: boolean;
          course_id: string;
          hours?: number;
          id?: string;
          issued_at?: string;
          kind?: string;
          legacy?: boolean;
          module_id?: string | null;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          user_id: string;
        };
        Update: {
          assessment_id?: string | null;
          code?: string;
          complementary?: boolean;
          course_id?: string;
          hours?: number;
          id?: string;
          issued_at?: string;
          kind?: string;
          legacy?: boolean;
          module_id?: string | null;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "certificates_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessment_attempts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "certificates_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "certificates_module_id_fkey";
            columns: ["module_id"];
            isOneToOne: false;
            referencedRelation: "course_modules";
            referencedColumns: ["id"];
          },
        ];
      };
      companies: {
        Row: {
          cnpj: string | null;
          code: string;
          created_at: string;
          id: string;
          industry: string | null;
          name: string;
          owner_id: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          cnpj?: string | null;
          code: string;
          created_at?: string;
          id?: string;
          industry?: string | null;
          name: string;
          owner_id?: string | null;
          status?: string;
        };
        Update: {
          cnpj?: string | null;
          code?: string;
          created_at?: string;
          id?: string;
          industry?: string | null;
          name?: string;
          owner_id?: string | null;
          status?: string;
        };
        Relationships: [];
      };
      company_employees: {
        Row: {
          company_id: string;
          current_position_id: string | null;
          email: string;
          ended_at: string | null;
          full_name: string;
          id: string;
          scope_id: string | null;
          started_at: string;
          target_position_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          current_position_id?: string | null;
          email: string;
          ended_at?: string | null;
          full_name: string;
          id?: string;
          scope_id?: string | null;
          started_at?: string;
          target_position_id?: string | null;
          user_id: string;
        };
        Update: {
          company_id?: string;
          current_position_id?: string | null;
          email?: string;
          ended_at?: string | null;
          full_name?: string;
          id?: string;
          scope_id?: string | null;
          started_at?: string;
          target_position_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "company_employees_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "company_employees_current_position_id_fkey";
            columns: ["current_position_id"];
            isOneToOne: false;
            referencedRelation: "company_positions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "company_employees_scope_id_fkey";
            columns: ["scope_id"];
            isOneToOne: false;
            referencedRelation: "organization_scopes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "company_employees_target_position_id_fkey";
            columns: ["target_position_id"];
            isOneToOne: false;
            referencedRelation: "company_positions";
            referencedColumns: ["id"];
          },
        ];
      };
      company_positions: {
        Row: {
          area: string;
          company_id: string;
          course_ids: string[];
          id: string;
          name: string;
          required_skills: string[];
          scope_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          area?: string;
          company_id: string;
          course_ids?: string[];
          id?: string;
          name: string;
          required_skills?: string[];
          scope_id?: string | null;
        };
        Update: {
          area?: string;
          company_id?: string;
          course_ids?: string[];
          id?: string;
          name?: string;
          required_skills?: string[];
          scope_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "company_positions_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "company_positions_scope_id_fkey";
            columns: ["scope_id"];
            isOneToOne: false;
            referencedRelation: "organization_scopes";
            referencedColumns: ["id"];
          },
        ];
      };
      course_modules: {
        Row: {
          course_id: string;
          game: NonNullable<Json>;
          hours: number;
          id: string;
          legacy: boolean;
          position: number;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          course_id: string;
          game?: NonNullable<Json>;
          hours?: number;
          id?: string;
          legacy?: boolean;
          position?: number;
          title: string;
        };
        Update: {
          course_id?: string;
          game?: NonNullable<Json>;
          hours?: number;
          id?: string;
          legacy?: boolean;
          position?: number;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "course_modules_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
        ];
      };
      course_skills: {
        Row: {
          course_id: string;
          skill_id: string;
        };
        ComputedFields: never;
        Insert: {
          course_id: string;
          skill_id: string;
        };
        Update: {
          course_id?: string;
          skill_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "course_skills_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "course_skills_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
        ];
      };
      courses: {
        Row: {
          category_id: string | null;
          completion_rate: number;
          created_at: string;
          description: string;
          hours: number;
          id: string;
          institution_id: string | null;
          instructor_id: string | null;
          instructor_name: string;
          level: string;
          media_approved: boolean;
          minutes_watched: number;
          published: boolean;
          rating: number;
          scope_id: string | null;
          slug: string;
          status: string;
          students_count: number;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          completion_rate?: number;
          created_at?: string;
          description?: string;
          hours?: number;
          id?: string;
          institution_id?: string | null;
          instructor_id?: string | null;
          instructor_name?: string;
          level?: string;
          media_approved?: boolean;
          minutes_watched?: number;
          published?: boolean;
          rating?: number;
          scope_id?: string | null;
          slug: string;
          status?: string;
          students_count?: number;
          title: string;
        };
        Update: {
          category_id?: string | null;
          completion_rate?: number;
          created_at?: string;
          description?: string;
          hours?: number;
          id?: string;
          institution_id?: string | null;
          instructor_id?: string | null;
          instructor_name?: string;
          level?: string;
          media_approved?: boolean;
          minutes_watched?: number;
          published?: boolean;
          rating?: number;
          scope_id?: string | null;
          slug?: string;
          status?: string;
          students_count?: number;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "courses_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "courses_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "courses_scope_id_fkey";
            columns: ["scope_id"];
            isOneToOne: false;
            referencedRelation: "organization_scopes";
            referencedColumns: ["id"];
          },
        ];
      };
      data_migration_log: {
        Row: {
          created_at: string;
          id: string;
          metric: string;
          migration: string;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          metric: string;
          migration: string;
          value: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          metric?: string;
          migration?: string;
          value?: number;
        };
        Relationships: [];
      };
      employability_preferences: {
        Row: {
          area: string | null;
          city: string | null;
          contract_type: string | null;
          matching_enabled: boolean;
          profile_role: Database["public"]["Enums"]["profile_role"];
          salary_range: string | null;
          state: string | null;
          updated_at: string;
          user_id: string;
          work_model: string | null;
        };
        ComputedFields: never;
        Insert: {
          area?: string | null;
          city?: string | null;
          contract_type?: string | null;
          matching_enabled?: boolean;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          salary_range?: string | null;
          state?: string | null;
          updated_at?: string;
          user_id: string;
          work_model?: string | null;
        };
        Update: {
          area?: string | null;
          city?: string | null;
          contract_type?: string | null;
          matching_enabled?: boolean;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          salary_range?: string | null;
          state?: string | null;
          updated_at?: string;
          user_id?: string;
          work_model?: string | null;
        };
        Relationships: [];
      };
      enrollments: {
        Row: {
          completed_at: string | null;
          course_id: string;
          created_at: string;
          id: string;
          profile_role: Database["public"]["Enums"]["profile_role"];
          progress: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          course_id: string;
          created_at?: string;
          id?: string;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          progress?: number;
          user_id: string;
        };
        Update: {
          completed_at?: string | null;
          course_id?: string;
          created_at?: string;
          id?: string;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          progress?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
        ];
      };
      fund_settings: {
        Row: {
          audience_weight: number;
          completion_weight: number;
          id: boolean;
          preset: string;
          production_weight: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          audience_weight?: number;
          completion_weight?: number;
          id?: boolean;
          preset?: string;
          production_weight?: number;
          updated_at?: string;
        };
        Update: {
          audience_weight?: number;
          completion_weight?: number;
          id?: boolean;
          preset?: string;
          production_weight?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      ies_teachers: {
        Row: {
          created_at: string;
          created_by: string;
          id: string;
          institution_id: string;
          professor_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          id?: string;
          institution_id: string;
          professor_id: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          id?: string;
          institution_id?: string;
          professor_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ies_teachers_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      institutions: {
        Row: {
          city: string | null;
          cnpj: string | null;
          created_at: string;
          id: string;
          name: string;
          owner_id: string | null;
          state: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          city?: string | null;
          cnpj?: string | null;
          created_at?: string;
          id?: string;
          name: string;
          owner_id?: string | null;
          state?: string | null;
          status?: string;
        };
        Update: {
          city?: string | null;
          cnpj?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          owner_id?: string | null;
          state?: string | null;
          status?: string;
        };
        Relationships: [];
      };
      jobs: {
        Row: {
          area: string;
          city: string | null;
          company_id: string;
          contract_type: string;
          created_at: string;
          culture_fit: string | null;
          description: string;
          desired_skills: string[];
          id: string;
          job_type: string;
          modality: string;
          required_skills: string[];
          salary_range: string | null;
          scope_id: string | null;
          seniority: string;
          state: string | null;
          status: Database["public"]["Enums"]["job_status"];
          title: string;
        };
        ComputedFields: never;
        Insert: {
          area?: string;
          city?: string | null;
          company_id: string;
          contract_type?: string;
          created_at?: string;
          culture_fit?: string | null;
          description?: string;
          desired_skills?: string[];
          id?: string;
          job_type?: string;
          modality?: string;
          required_skills?: string[];
          salary_range?: string | null;
          scope_id?: string | null;
          seniority?: string;
          state?: string | null;
          status?: Database["public"]["Enums"]["job_status"];
          title: string;
        };
        Update: {
          area?: string;
          city?: string | null;
          company_id?: string;
          contract_type?: string;
          created_at?: string;
          culture_fit?: string | null;
          description?: string;
          desired_skills?: string[];
          id?: string;
          job_type?: string;
          modality?: string;
          required_skills?: string[];
          salary_range?: string | null;
          scope_id?: string | null;
          seniority?: string;
          state?: string | null;
          status?: Database["public"]["Enums"]["job_status"];
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "jobs_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_scope_id_fkey";
            columns: ["scope_id"];
            isOneToOne: false;
            referencedRelation: "organization_scopes";
            referencedColumns: ["id"];
          },
        ];
      };
      learner_profiles: {
        Row: {
          classroom: string | null;
          course_name: string | null;
          education_level: string | null;
          employer_name: string | null;
          grace_until: string | null;
          institution_id: string | null;
          institution_name: string | null;
          level: number;
          matching_enabled: boolean;
          migrated_notice_for: string | null;
          profile_role: Database["public"]["Enums"]["profile_role"];
          registration_number: string | null;
          school_year: string | null;
          scope_id: string | null;
          seeks_job: boolean;
          semester: string | null;
          target_area: string | null;
          target_position: string | null;
          user_id: string;
          warned_for: string | null;
          works: boolean;
          xp: number;
        };
        ComputedFields: never;
        Insert: {
          classroom?: string | null;
          course_name?: string | null;
          education_level?: string | null;
          employer_name?: string | null;
          grace_until?: string | null;
          institution_id?: string | null;
          institution_name?: string | null;
          level?: number;
          matching_enabled?: boolean;
          migrated_notice_for?: string | null;
          profile_role: Database["public"]["Enums"]["profile_role"];
          registration_number?: string | null;
          school_year?: string | null;
          scope_id?: string | null;
          seeks_job?: boolean;
          semester?: string | null;
          target_area?: string | null;
          target_position?: string | null;
          user_id: string;
          warned_for?: string | null;
          works?: boolean;
          xp?: number;
        };
        Update: {
          classroom?: string | null;
          course_name?: string | null;
          education_level?: string | null;
          employer_name?: string | null;
          grace_until?: string | null;
          institution_id?: string | null;
          institution_name?: string | null;
          level?: number;
          matching_enabled?: boolean;
          migrated_notice_for?: string | null;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          registration_number?: string | null;
          school_year?: string | null;
          scope_id?: string | null;
          seeks_job?: boolean;
          semester?: string | null;
          target_area?: string | null;
          target_position?: string | null;
          user_id?: string;
          warned_for?: string | null;
          works?: boolean;
          xp?: number;
        };
        Relationships: [
          {
            foreignKeyName: "learner_profiles_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "learner_profiles_scope_id_fkey";
            columns: ["scope_id"];
            isOneToOne: false;
            referencedRelation: "organization_scopes";
            referencedColumns: ["id"];
          },
        ];
      };
      lesson_views: {
        Row: {
          created_at: string;
          id: string;
          lesson_id: string;
          profile_role: Database["public"]["Enums"]["profile_role"];
          seconds_watched: number;
          user_id: string;
          viewed_on: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          lesson_id: string;
          profile_role: Database["public"]["Enums"]["profile_role"];
          seconds_watched: number;
          user_id: string;
          viewed_on?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          lesson_id?: string;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          seconds_watched?: number;
          user_id?: string;
          viewed_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lesson_views_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
        ];
      };
      lessons: {
        Row: {
          course_id: string;
          duration_min: number;
          id: string;
          module_id: string | null;
          position: number;
          title: string;
          video_path: string | null;
        };
        ComputedFields: never;
        Insert: {
          course_id: string;
          duration_min?: number;
          id?: string;
          module_id?: string | null;
          position?: number;
          title: string;
          video_path?: string | null;
        };
        Update: {
          course_id?: string;
          duration_min?: number;
          id?: string;
          module_id?: string | null;
          position?: number;
          title?: string;
          video_path?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "lessons_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lessons_module_id_fkey";
            columns: ["module_id"];
            isOneToOne: false;
            referencedRelation: "course_modules";
            referencedColumns: ["id"];
          },
        ];
      };
      matches: {
        Row: {
          accepted_at: string | null;
          created_at: string;
          id: string;
          job_id: string;
          matched_skills: string[];
          profile_role: Database["public"]["Enums"]["profile_role"];
          reasons: string[];
          registration_link: string | null;
          review_status: string;
          score: number;
          status: Database["public"]["Enums"]["match_status"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          created_at?: string;
          id?: string;
          job_id: string;
          matched_skills?: string[];
          profile_role?: Database["public"]["Enums"]["profile_role"];
          reasons?: string[];
          registration_link?: string | null;
          review_status?: string;
          score?: number;
          status?: Database["public"]["Enums"]["match_status"];
          user_id: string;
        };
        Update: {
          accepted_at?: string | null;
          created_at?: string;
          id?: string;
          job_id?: string;
          matched_skills?: string[];
          profile_role?: Database["public"]["Enums"]["profile_role"];
          reasons?: string[];
          registration_link?: string | null;
          review_status?: string;
          score?: number;
          status?: Database["public"]["Enums"]["match_status"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "matches_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      module_assessments: {
        Row: {
          id: string;
          minimum_score: number;
          module_id: string;
          questions: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          minimum_score?: number;
          module_id: string;
          questions: NonNullable<Json>;
        };
        Update: {
          id?: string;
          minimum_score?: number;
          module_id?: string;
          questions?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "module_assessments_module_id_fkey";
            columns: ["module_id"];
            isOneToOne: true;
            referencedRelation: "course_modules";
            referencedColumns: ["id"];
          },
        ];
      };
      monthly_funds: {
        Row: {
          closed_at: string;
          ies_fund_cents: number;
          month: string;
          teacher_fund_cents: number;
          total_revenue_cents: number;
          weights: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          closed_at?: string;
          ies_fund_cents: number;
          month: string;
          teacher_fund_cents: number;
          total_revenue_cents: number;
          weights: NonNullable<Json>;
        };
        Update: {
          closed_at?: string;
          ies_fund_cents?: number;
          month?: string;
          teacher_fund_cents?: number;
          total_revenue_cents?: number;
          weights?: NonNullable<Json>;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          body: string | null;
          created_at: string;
          id: string;
          profile_role: Database["public"]["Enums"]["profile_role"] | null;
          read: boolean;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          created_at?: string;
          id?: string;
          profile_role?: Database["public"]["Enums"]["profile_role"] | null;
          read?: boolean;
          title: string;
          user_id: string;
        };
        Update: {
          body?: string | null;
          created_at?: string;
          id?: string;
          profile_role?: Database["public"]["Enums"]["profile_role"] | null;
          read?: boolean;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      organization_memberships: {
        Row: {
          created_at: string;
          created_by: string;
          email: string;
          full_name: string;
          function_title: string;
          id: string;
          last_access_at: string | null;
          organization_id: string;
          organization_type: string;
          permissions: string[];
          scope_ids: string[];
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          email: string;
          full_name: string;
          function_title?: string;
          id?: string;
          last_access_at?: string | null;
          organization_id: string;
          organization_type: string;
          permissions?: string[];
          scope_ids?: string[];
          status?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          email?: string;
          full_name?: string;
          function_title?: string;
          id?: string;
          last_access_at?: string | null;
          organization_id?: string;
          organization_type?: string;
          permissions?: string[];
          scope_ids?: string[];
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      organization_scopes: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          name: string;
          organization_id: string;
          organization_type: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          kind: string;
          name: string;
          organization_id: string;
          organization_type: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: string;
          name?: string;
          organization_id?: string;
          organization_type?: string;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          amount_cents: number;
          created_at: string;
          description: string;
          id: string;
          method: string;
          paid_at: string | null;
          reference: string | null;
          status: string;
          subscription_id: string | null;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount_cents?: number;
          created_at?: string;
          description?: string;
          id?: string;
          method?: string;
          paid_at?: string | null;
          reference?: string | null;
          status?: string;
          subscription_id?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          amount_cents?: number;
          created_at?: string;
          description?: string;
          id?: string;
          method?: string;
          paid_at?: string | null;
          reference?: string | null;
          status?: string;
          subscription_id?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payments_subscription_id_fkey";
            columns: ["subscription_id"];
            isOneToOne: false;
            referencedRelation: "subscriptions";
            referencedColumns: ["id"];
          },
        ];
      };
      payout_accounts: {
        Row: {
          account: string;
          bank_code: string;
          branch: string;
          holder_name: string;
          owner_id: string;
          owner_type: string;
          pix_key: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          account: string;
          bank_code: string;
          branch: string;
          holder_name: string;
          owner_id: string;
          owner_type: string;
          pix_key?: string | null;
          updated_at?: string;
        };
        Update: {
          account?: string;
          bank_code?: string;
          branch?: string;
          holder_name?: string;
          owner_id?: string;
          owner_type?: string;
          pix_key?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      plans: {
        Row: {
          active: boolean;
          audience: Database["public"]["Enums"]["profile_role"];
          code: string;
          created_at: string;
          description: string;
          features: string[];
          highlight: boolean;
          id: string;
          name: string;
          position: number;
          price_month_cents: number;
          price_year_cents: number;
          unit: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          audience: Database["public"]["Enums"]["profile_role"];
          code: string;
          created_at?: string;
          description?: string;
          features?: string[];
          highlight?: boolean;
          id?: string;
          name: string;
          position?: number;
          price_month_cents?: number;
          price_year_cents?: number;
          unit?: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          audience?: Database["public"]["Enums"]["profile_role"];
          code?: string;
          created_at?: string;
          description?: string;
          features?: string[];
          highlight?: boolean;
          id?: string;
          name?: string;
          position?: number;
          price_month_cents?: number;
          price_year_cents?: number;
          unit?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      platform_settings: {
        Row: {
          id: boolean;
          student_grace_days: number;
          student_warning_days: number;
          test_profile_switch_enabled: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: boolean;
          student_grace_days?: number;
          student_warning_days?: number;
          test_profile_switch_enabled?: boolean;
          updated_at?: string;
        };
        Update: {
          id?: boolean;
          student_grace_days?: number;
          student_warning_days?: number;
          test_profile_switch_enabled?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      profile_tests: {
        Row: {
          questions: NonNullable<Json>;
          test_type: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          questions: NonNullable<Json>;
          test_type: string;
          title: string;
        };
        Update: {
          questions?: NonNullable<Json>;
          test_type?: string;
          title?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          company_id: string | null;
          created_at: string;
          current_position: string | null;
          education_level: string | null;
          email: string | null;
          full_name: string;
          id: string;
          institution_id: string | null;
          level: number;
          matching_enabled: boolean;
          plan: string;
          role: Database["public"]["Enums"]["profile_role"] | null;
          streak: number;
          target_position: string | null;
          updated_at: string;
          xp: number;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          company_id?: string | null;
          created_at?: string;
          current_position?: string | null;
          education_level?: string | null;
          email?: string | null;
          full_name?: string;
          id: string;
          institution_id?: string | null;
          level?: number;
          matching_enabled?: boolean;
          plan?: string;
          role?: Database["public"]["Enums"]["profile_role"] | null;
          streak?: number;
          target_position?: string | null;
          updated_at?: string;
          xp?: number;
        };
        Update: {
          avatar_url?: string | null;
          company_id?: string | null;
          created_at?: string;
          current_position?: string | null;
          education_level?: string | null;
          email?: string | null;
          full_name?: string;
          id?: string;
          institution_id?: string | null;
          level?: number;
          matching_enabled?: boolean;
          plan?: string;
          role?: Database["public"]["Enums"]["profile_role"] | null;
          streak?: number;
          target_position?: string | null;
          updated_at?: string;
          xp?: number;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profiles_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      skills: {
        Row: {
          id: string;
          name: string;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          name: string;
          slug: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
        };
        Relationships: [];
      };
      student_import_batches: {
        Row: {
          accepted: number;
          created_at: string;
          created_by: string;
          filename: string | null;
          id: string;
          institution_id: string;
          rejected: number;
        };
        ComputedFields: never;
        Insert: {
          accepted?: number;
          created_at?: string;
          created_by: string;
          filename?: string | null;
          id?: string;
          institution_id: string;
          rejected?: number;
        };
        Update: {
          accepted?: number;
          created_at?: string;
          created_by?: string;
          filename?: string | null;
          id?: string;
          institution_id?: string;
          rejected?: number;
        };
        Relationships: [
          {
            foreignKeyName: "student_import_batches_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      student_invites: {
        Row: {
          batch_id: string;
          claimed_at: string | null;
          claimed_by: string | null;
          classroom: string | null;
          course_name: string | null;
          created_at: string;
          created_by: string;
          education_level: string;
          email: string;
          full_name: string;
          id: string;
          institution_id: string;
          registration_number: string | null;
          school_year: string | null;
          scope_id: string | null;
          semester: string | null;
          status: string;
          valid_until: string;
        };
        ComputedFields: never;
        Insert: {
          batch_id: string;
          claimed_at?: string | null;
          claimed_by?: string | null;
          classroom?: string | null;
          course_name?: string | null;
          created_at?: string;
          created_by: string;
          education_level: string;
          email: string;
          full_name: string;
          id?: string;
          institution_id: string;
          registration_number?: string | null;
          school_year?: string | null;
          scope_id?: string | null;
          semester?: string | null;
          status?: string;
          valid_until: string;
        };
        Update: {
          batch_id?: string;
          claimed_at?: string | null;
          claimed_by?: string | null;
          classroom?: string | null;
          course_name?: string | null;
          created_at?: string;
          created_by?: string;
          education_level?: string;
          email?: string;
          full_name?: string;
          id?: string;
          institution_id?: string;
          registration_number?: string | null;
          school_year?: string | null;
          scope_id?: string | null;
          semester?: string | null;
          status?: string;
          valid_until?: string;
        };
        Relationships: [
          {
            foreignKeyName: "student_invites_batch_id_fkey";
            columns: ["batch_id"];
            isOneToOne: false;
            referencedRelation: "student_import_batches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_invites_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_invites_scope_id_fkey";
            columns: ["scope_id"];
            isOneToOne: false;
            referencedRelation: "organization_scopes";
            referencedColumns: ["id"];
          },
        ];
      };
      student_verifications: {
        Row: {
          file_path: string | null;
          id: string;
          institution_id: string | null;
          invite_id: string | null;
          rejection_reason: string | null;
          scope_id: string | null;
          source: string;
          status: string;
          submitted_at: string;
          user_id: string;
          valid_until: string | null;
          validated_at: string | null;
          validated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          file_path?: string | null;
          id?: string;
          institution_id?: string | null;
          invite_id?: string | null;
          rejection_reason?: string | null;
          scope_id?: string | null;
          source?: string;
          status?: string;
          submitted_at?: string;
          user_id: string;
          valid_until?: string | null;
          validated_at?: string | null;
          validated_by?: string | null;
        };
        Update: {
          file_path?: string | null;
          id?: string;
          institution_id?: string | null;
          invite_id?: string | null;
          rejection_reason?: string | null;
          scope_id?: string | null;
          source?: string;
          status?: string;
          submitted_at?: string;
          user_id?: string;
          valid_until?: string | null;
          validated_at?: string | null;
          validated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "student_verifications_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_verifications_scope_id_fkey";
            columns: ["scope_id"];
            isOneToOne: false;
            referencedRelation: "organization_scopes";
            referencedColumns: ["id"];
          },
        ];
      };
      subscriptions: {
        Row: {
          amount_cents: number;
          company_id: string | null;
          created_at: string;
          current_period_end: string | null;
          cycle: string;
          id: string;
          institution_id: string | null;
          pending_effective_at: string | null;
          pending_plan_id: string | null;
          plan_id: string | null;
          seats: number;
          started_at: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents?: number;
          company_id?: string | null;
          created_at?: string;
          current_period_end?: string | null;
          cycle?: string;
          id?: string;
          institution_id?: string | null;
          pending_effective_at?: string | null;
          pending_plan_id?: string | null;
          plan_id?: string | null;
          seats?: number;
          started_at?: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          amount_cents?: number;
          company_id?: string | null;
          created_at?: string;
          current_period_end?: string | null;
          cycle?: string;
          id?: string;
          institution_id?: string | null;
          pending_effective_at?: string | null;
          pending_plan_id?: string | null;
          plan_id?: string | null;
          seats?: number;
          started_at?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subscriptions_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_pending_plan_id_fkey";
            columns: ["pending_plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      test_profile_access: {
        Row: {
          company_id: string | null;
          created_at: string;
          institution_id: string | null;
          role: Database["public"]["Enums"]["profile_role"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          company_id?: string | null;
          created_at?: string;
          institution_id?: string | null;
          role: Database["public"]["Enums"]["profile_role"];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          company_id?: string | null;
          created_at?: string;
          institution_id?: string | null;
          role?: Database["public"]["Enums"]["profile_role"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "test_profile_access_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "test_profile_access_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      user_competencies: {
        Row: {
          acquired_at: string;
          id: string;
          level: number;
          origin: string;
          profile_role: Database["public"]["Enums"]["profile_role"];
          skill_id: string;
          user_id: string;
          verified: boolean;
        };
        ComputedFields: never;
        Insert: {
          acquired_at?: string;
          id?: string;
          level?: number;
          origin: string;
          profile_role: Database["public"]["Enums"]["profile_role"];
          skill_id: string;
          user_id: string;
          verified?: boolean;
        };
        Update: {
          acquired_at?: string;
          id?: string;
          level?: number;
          origin?: string;
          profile_role?: Database["public"]["Enums"]["profile_role"];
          skill_id?: string;
          user_id?: string;
          verified?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "user_competencies_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accepted_candidate_profiles: {
        Args: { _company: string };
        Returns: {
          email: string;
          full_name: string;
          match_id: string;
          skills: string[];
        }[];
      };
      activate_organization: {
        Args: { _id: string; _type: string };
        Returns: undefined;
      };
      admin_register_professor: { Args: { _email: string }; Returns: string };
      admin_run_student_lifecycle: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      apply_academic_extraction: {
        Args: { _doc: string; _skills: string[] };
        Returns: number;
      };
      author_assessment: { Args: { _module: string }; Returns: Json };
      author_metrics: {
        Args: { _month?: string };
        Returns: {
          approved_minutes: number;
          audience: number;
          completion: number;
          course_id: string;
          eligible_minutes: number;
          estimated_cents: number;
          fund_type: string;
          owner_id: string;
          production: number;
          score: number;
          title: string;
        }[];
      };
      calculate_author_fund: {
        Args: { _month: string };
        Returns: {
          approved_minutes: number;
          audience: number;
          completion: number;
          course_id: string;
          eligible_minutes: number;
          estimated_cents: number;
          fund_type: string;
          owner_id: string;
          production: number;
          score: number;
          title: string;
        }[];
      };
      can_manage_membership: {
        Args: {
          _id: string;
          _permissions: string[];
          _scopes: string[];
          _type: string;
        };
        Returns: boolean;
      };
      can_submit_declaration: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      can_validate_student: {
        Args: { _institution: string; _scope?: string };
        Returns: boolean;
      };
      claim_student_invites: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      close_month: { Args: { _month: string }; Returns: undefined };
      company_billing: { Args: { _company: string }; Returns: Json };
      company_report: { Args: { _company: string }; Returns: Json };
      company_update_match: {
        Args: { _link?: string; _match: string; _status: string };
        Returns: undefined;
      };
      configure_profile: {
        Args: {
          _details: Json;
          _role: Database["public"]["Enums"]["profile_role"];
        };
        Returns: undefined;
      };
      course_action: {
        Args: { _action: string; _course: string };
        Returns: undefined;
      };
      create_matches: {
        Args: { _job?: string; _user?: string };
        Returns: number;
      };
      current_profile_role: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Enums"]["profile_role"];
      };
      employee_competencies: {
        Args: { _company: string };
        Returns: {
          employee_id: string;
          skill: string;
        }[];
      };
      expire_student_verifications: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      generate_job_matches: { Args: { _job: string }; Returns: number };
      get_assessment: { Args: { _module: string }; Returns: Json };
      get_profile_test: { Args: { _type: string }; Returns: Json };
      grant_course_competencies: {
        Args: {
          _course: string;
          _role: Database["public"]["Enums"]["profile_role"];
          _user: string;
        };
        Returns: number;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      ies_aggregate_report: { Args: { _institution: string }; Returns: Json };
      ies_link_teacher: {
        Args: { _email: string; _institution: string };
        Returns: string;
      };
      ies_list_courses: {
        Args: { _institution: string };
        Returns: {
          course_id: string;
          enrollments: number;
          hours: number;
          modules: number;
          scope_id: string;
          scope_name: string;
          status: string;
          title: string;
        }[];
      };
      ies_list_teachers: {
        Args: { _institution: string };
        Returns: {
          email: string;
          full_name: string;
          link_id: string;
          linked_at: string;
          status: string;
        }[];
      };
      ies_report_scopes: { Args: { _institution: string }; Returns: string[] };
      ies_set_course_scope: {
        Args: { _course: string; _scope: string };
        Returns: undefined;
      };
      ies_suppress: {
        Args: { _k?: number; _partition?: boolean; _rows: Json };
        Returns: Json;
      };
      ies_unlink_teacher: { Args: { _link: string }; Returns: undefined };
      import_student_invites: {
        Args: {
          _confirm?: boolean;
          _filename?: string;
          _institution: string;
          _rows: Json;
        };
        Returns: Json;
      };
      institution_indicators: {
        Args: { _institution_id: string };
        Returns: {
          completion: number;
          enrollments: number;
          hours: number;
          students: number;
        }[];
      };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_upgrade_staff: { Args: Record<PropertyKey, never>; Returns: boolean };
      lesson_minutes: {
        Args: { _from: string; _to: string };
        Returns: {
          lesson_id: string;
          minutes: number;
        }[];
      };
      manage_company: {
        Args: { _action: string; _company: string; _payload: Json };
        Returns: string;
      };
      manage_organization_access: {
        Args: { _action: string; _id: string; _payload: Json; _type: string };
        Returns: string;
      };
      mark_author_payment: {
        Args: { _id: string; _reference: string };
        Returns: undefined;
      };
      migrate_learner_role: {
        Args: {
          _from: Database["public"]["Enums"]["profile_role"];
          _to: Database["public"]["Enums"]["profile_role"];
          _user: string;
        };
        Returns: undefined;
      };
      my_competencies: {
        Args: Record<PropertyKey, never>;
        Returns: {
          acquired_at: string;
          level: number;
          name: string;
          origin: string;
          skill_id: string;
          verified: boolean;
        }[];
      };
      normalize_education_level: { Args: { _value: string }; Returns: string };
      normalize_text: { Args: { _value: string }; Returns: string };
      organization_access: {
        Args: { _id: string; _type: string };
        Returns: Json;
      };
      organization_access_options: {
        Args: Record<PropertyKey, never>;
        Returns: {
          name: string;
          organization_id: string;
          organization_type: string;
        }[];
      };
      organization_member: {
        Args: { _id: string; _type: string };
        Returns: boolean;
      };
      organization_owner: {
        Args: { _id: string; _type: string };
        Returns: string;
      };
      organization_permission: {
        Args: {
          _id: string;
          _permission: string;
          _scope?: string;
          _type: string;
        };
        Returns: boolean;
      };
      owns_company: { Args: { _company_id: string }; Returns: boolean };
      owns_job: { Args: { _job_id: string }; Returns: boolean };
      record_lesson_view: {
        Args: { _lesson: string; _seconds: number };
        Returns: undefined;
      };
      register_academic_document: { Args: { _path: string }; Returns: string };
      resolve_institution_scope: {
        Args: { _course: string; _institution: string };
        Returns: string;
      };
      respond_match: {
        Args: { _accept: boolean; _match: string };
        Returns: undefined;
      };
      run_student_lifecycle: { Args: Record<PropertyKey, never>; Returns: Json };
      save_course_content: {
        Args: { _course: string; _payload: Json };
        Returns: string;
      };
      save_payout_account: { Args: { _payload: Json }; Returns: undefined };
      search_institutions: {
        Args: { _query: string };
        Returns: {
          city: string;
          id: string;
          name: string;
          state: string;
        }[];
      };
      set_matching: { Args: { _enabled: boolean }; Returns: undefined };
      student_deadline: { Args: { _user: string }; Returns: string };
      student_status: { Args: Record<PropertyKey, never>; Returns: Json };
      submit_assessment: {
        Args: { _answers: Json; _module: string };
        Returns: Json;
      };
      submit_profile_test: {
        Args: { _answers: Json; _type: string };
        Returns: Json;
      };
      submit_student_verification: { Args: { _file: string }; Returns: string };
      switch_test_profile: {
        Args: { _role: Database["public"]["Enums"]["profile_role"] };
        Returns: undefined;
      };
      teacher_dashboard: { Args: { _month?: string }; Returns: Json };
      test_switch_enabled: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      validate_student_verification: {
        Args: {
          _approved: boolean;
          _id: string;
          _reason: string;
          _until: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      app_role: "admin" | "staff";
      job_status: "aberta" | "encerrada";
      match_status: "sugerida" | "aceita" | "ignorada";
      profile_role: "estudante" | "geral" | "colaborador" | "professor" | "ies" | "empresa";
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "staff"],
      job_status: ["aberta", "encerrada"],
      match_status: ["sugerida", "aceita", "ignorada"],
      profile_role: ["estudante", "geral", "colaborador", "professor", "ies", "empresa"],
    },
  },
} as const;
