export type Json =
  | string
  | number
  | boolean
  | null
  | {[key: string]: Json | undefined}
  | Json[];

export type DbAppLang = 'en' | 'fr' | 'ar';
export type DbAppRole = 'owner' | 'admin' | 'editor' | 'author' | 'reviewer';
export type DbArticleStatus =
  | 'draft'
  | 'editorial_review'
  | 'fact_check'
  | 'approved'
  | 'scheduled'
  | 'published'
  | 'archived';
export type DbReviewStage = 'editorial_review' | 'fact_check';
export type DbReviewDecision = 'approved' | 'changes_requested' | 'rejected';
export type DbSourceType =
  | 'primary_data'
  | 'official_report'
  | 'academic'
  | 'institutional'
  | 'archive';
export type DbMediaVisibility = 'public' | 'private';
export type DbScheduleStatus = 'pending' | 'executed' | 'cancelled';
export type DbAdPlacementType = 'adsense' | 'direct' | 'house_notice';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          preferred_language: DbAppLang;
          avatar_url: string | null;
          mfa_enforced: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          preferred_language?: DbAppLang;
          avatar_url?: string | null;
          mfa_enforced?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          preferred_language?: DbAppLang;
          avatar_url?: string | null;
          mfa_enforced?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          user_id: string;
          role: DbAppRole;
          granted_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          role: DbAppRole;
          granted_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          role?: DbAppRole;
          granted_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_roles_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      media_assets: {
        Row: {
          id: string;
          storage_bucket: 'public-editorial' | 'private-drafts';
          storage_path: string;
          mime_type: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
          byte_size: number;
          alt_text: string | null;
          credit: string | null;
          uploaded_by: string;
          visibility: DbMediaVisibility;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          storage_bucket: 'public-editorial' | 'private-drafts';
          storage_path: string;
          mime_type: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
          byte_size: number;
          alt_text?: string | null;
          credit?: string | null;
          uploaded_by: string;
          visibility?: DbMediaVisibility;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          storage_bucket?: 'public-editorial' | 'private-drafts';
          storage_path?: string;
          mime_type?: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
          byte_size?: number;
          alt_text?: string | null;
          credit?: string | null;
          uploaded_by?: string;
          visibility?: DbMediaVisibility;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      authors: {
        Row: {
          id: string;
          profile_id: string | null;
          slug: string;
          full_name: string;
          role_title_en: string | null;
          role_title_fr: string | null;
          role_title_ar: string | null;
          bio_en: string | null;
          bio_fr: string | null;
          bio_ar: string | null;
          avatar_asset_id: string | null;
          is_public: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          profile_id?: string | null;
          slug: string;
          full_name: string;
          role_title_en?: string | null;
          role_title_fr?: string | null;
          role_title_ar?: string | null;
          bio_en?: string | null;
          bio_fr?: string | null;
          bio_ar?: string | null;
          avatar_asset_id?: string | null;
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          profile_id?: string | null;
          slug?: string;
          full_name?: string;
          role_title_en?: string | null;
          role_title_fr?: string | null;
          role_title_ar?: string | null;
          bio_en?: string | null;
          bio_fr?: string | null;
          bio_ar?: string | null;
          avatar_asset_id?: string | null;
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          parent_id: string | null;
          slug: string;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          parent_id?: string | null;
          slug: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          parent_id?: string | null;
          slug?: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      category_translations: {
        Row: {
          id: string;
          category_id: string;
          lang: DbAppLang;
          name: string;
          description: string;
          seo_title: string | null;
          seo_description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          category_id: string;
          lang: DbAppLang;
          name: string;
          description?: string;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          category_id?: string;
          lang?: DbAppLang;
          name?: string;
          description?: string;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      articles: {
        Row: {
          id: string;
          translation_group_id: string;
          category_id: string;
          primary_author_id: string;
          created_by: string;
          is_featured: boolean;
          is_sponsored: boolean;
          sponsor_name: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          translation_group_id?: string;
          category_id: string;
          primary_author_id: string;
          created_by: string;
          is_featured?: boolean;
          is_sponsored?: boolean;
          sponsor_name?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          translation_group_id?: string;
          category_id?: string;
          primary_author_id?: string;
          created_by?: string;
          is_featured?: boolean;
          is_sponsored?: boolean;
          sponsor_name?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      article_translations: {
        Row: {
          id: string;
          article_id: string;
          lang: DbAppLang;
          slug: string;
          title: string;
          excerpt: string;
          content_blocks: Json;
          cover_asset_id: string | null;
          image_credit: string | null;
          reading_time_minutes: number;
          status: DbArticleStatus;
          seo_title: string | null;
          seo_description: string | null;
          reviewer_id: string | null;
          approved_by: string | null;
          published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          article_id: string;
          lang: DbAppLang;
          slug: string;
          title: string;
          excerpt: string;
          content_blocks?: Json;
          cover_asset_id?: string | null;
          image_credit?: string | null;
          reading_time_minutes?: number;
          status?: DbArticleStatus;
          seo_title?: string | null;
          seo_description?: string | null;
          reviewer_id?: string | null;
          approved_by?: string | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          article_id?: string;
          lang?: DbAppLang;
          slug?: string;
          title?: string;
          excerpt?: string;
          content_blocks?: Json;
          cover_asset_id?: string | null;
          image_credit?: string | null;
          reading_time_minutes?: number;
          status?: DbArticleStatus;
          seo_title?: string | null;
          seo_description?: string | null;
          reviewer_id?: string | null;
          approved_by?: string | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tags: {
        Row: {
          id: string;
          slug: string;
          name_en: string;
          name_fr: string;
          name_ar: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name_en: string;
          name_fr: string;
          name_ar: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name_en?: string;
          name_fr?: string;
          name_ar?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      article_tags: {
        Row: {
          article_id: string;
          tag_id: string;
        };
        Insert: {
          article_id: string;
          tag_id: string;
        };
        Update: {
          article_id?: string;
          tag_id?: string;
        };
        Relationships: [];
      };
      editorial_reviews: {
        Row: {
          id: string;
          article_translation_id: string;
          reviewer_id: string;
          stage: DbReviewStage;
          decision: DbReviewDecision;
          notes: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          article_translation_id: string;
          reviewer_id: string;
          stage: DbReviewStage;
          decision: DbReviewDecision;
          notes: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          article_translation_id?: string;
          reviewer_id?: string;
          stage?: DbReviewStage;
          decision?: DbReviewDecision;
          notes?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      article_sources: {
        Row: {
          id: string;
          article_translation_id: string;
          title: string;
          publisher: string;
          url: string;
          source_type: DbSourceType;
          verified_by: string | null;
          verified_at: string | null;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          article_translation_id: string;
          title: string;
          publisher: string;
          url: string;
          source_type?: DbSourceType;
          verified_by?: string | null;
          verified_at?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          article_translation_id?: string;
          title?: string;
          publisher?: string;
          url?: string;
          source_type?: DbSourceType;
          verified_by?: string | null;
          verified_at?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      publication_schedule: {
        Row: {
          id: string;
          article_translation_id: string;
          scheduled_for: string;
          scheduled_by: string;
          executed_at: string | null;
          status: DbScheduleStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          article_translation_id: string;
          scheduled_for: string;
          scheduled_by: string;
          executed_at?: string | null;
          status?: DbScheduleStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          article_translation_id?: string;
          scheduled_for?: string;
          scheduled_by?: string;
          executed_at?: string | null;
          status?: DbScheduleStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      advertising_placements: {
        Row: {
          id: string;
          slot_key: string;
          placement_type: DbAdPlacementType;
          provider_ref: string | null;
          is_enabled: boolean;
          label_en: string | null;
          label_fr: string | null;
          label_ar: string | null;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slot_key: string;
          placement_type?: DbAdPlacementType;
          provider_ref?: string | null;
          is_enabled?: boolean;
          label_en?: string | null;
          label_fr?: string | null;
          label_ar?: string | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slot_key?: string;
          placement_type?: DbAdPlacementType;
          provider_ref?: string | null;
          is_enabled?: boolean;
          label_en?: string | null;
          label_fr?: string | null;
          label_ar?: string | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_settings: {
        Row: {
          key: string;
          value: Json;
          is_public: boolean;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          key: string;
          value?: Json;
          is_public?: boolean;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          key?: string;
          value?: Json;
          is_public?: boolean;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          actor_role: string | null;
          action: string;
          target_table: string;
          target_id: string | null;
          metadata: Json;
          ip_hash: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          actor_role?: string | null;
          action: string;
          target_table: string;
          target_id?: string | null;
          metadata?: Json;
          ip_hash?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          actor_id?: string | null;
          actor_role?: string | null;
          action?: string;
          target_table?: string;
          target_id?: string | null;
          metadata?: Json;
          ip_hash?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      bootstrap_initial_owner: {
        Args: {target_user_id: string};
        Returns: undefined;
      };
      current_user_role: {
        Args: Record<string, never>;
        Returns: DbAppRole | null;
      };
      has_any_role: {
        Args: {allowed_roles: DbAppRole[]};
        Returns: boolean;
      };
      is_article_owner: {
        Args: {p_article_id: string};
        Returns: boolean;
      };
    };
    Enums: {
      app_lang: DbAppLang;
      app_role: DbAppRole;
      article_status: DbArticleStatus;
      review_stage: DbReviewStage;
      review_decision: DbReviewDecision;
      source_type: DbSourceType;
      media_visibility: DbMediaVisibility;
      schedule_status: DbScheduleStatus;
      ad_placement_type: DbAdPlacementType;
    };
    CompositeTypes: Record<string, never>;
  };
}
