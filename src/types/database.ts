export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          username: string
          avatar_url: string | null
          draw_credits: number
          reward_tickets: number
          referral_code: string
          referred_by_id: string | null
          created_at: string
          updated_at: string | null
          display_name: string | null
          bio: string | null
          favorite_card_id: string | null
          avatar_type: string
          banner_type: string
          level: number
          xp: number
          wins: number
          losses: number
          collection_count: number
          squad_power: number
          last_active_at: string
          claimed_invite_milestones: number[]
          role: string
          daily_streak: number
          last_claimed_date: string | null
          missions: Json
          starter_claimed: boolean
          starter_draws_remaining: number
          starter_completed: boolean
          starter_show_onboarding: boolean
          starter_pack_completed: boolean
          starter_draws_used: number
          starter_pack_completed_at: string | null
        }
        Insert: {
          id: string
          username: string
          avatar_url?: string | null
          draw_credits?: number
          reward_tickets?: number
          referral_code: string
          referred_by_id?: string | null
          created_at?: string
          updated_at?: string | null
          display_name?: string | null
          bio?: string | null
          favorite_card_id?: string | null
          avatar_type?: string
          banner_type?: string
          level?: number
          xp?: number
          wins?: number
          losses?: number
          collection_count?: number
          squad_power?: number
          last_active_at?: string
          claimed_invite_milestones?: number[]
          role?: string
          daily_streak?: number
          last_claimed_date?: string | null
          missions?: Json
          starter_claimed?: boolean
          starter_draws_remaining?: number
          starter_completed?: boolean
          starter_show_onboarding?: boolean
          starter_pack_completed?: boolean
          starter_draws_used?: number
          starter_pack_completed_at?: string | null
        }
        Update: {
          id?: string
          username?: string
          avatar_url?: string | null
          draw_credits?: number
          reward_tickets?: number
          referral_code?: string
          referred_by_id?: string | null
          created_at?: string
          updated_at?: string | null
          display_name?: string | null
          bio?: string | null
          favorite_card_id?: string | null
          avatar_type?: string
          banner_type?: string
          level?: number
          xp?: number
          wins?: number
          losses?: number
          collection_count?: number
          squad_power?: number
          last_active_at?: string
          claimed_invite_milestones?: number[]
          role?: string
          daily_streak?: number
          last_claimed_date?: string | null
          missions?: Json
          starter_claimed?: boolean
          starter_draws_remaining?: number
          starter_completed?: boolean
          starter_show_onboarding?: boolean
          starter_pack_completed?: boolean
          starter_draws_used?: number
          starter_pack_completed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_id_fkey"
            columns: ["referred_by_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_favorite_card_id_fkey"
            columns: ["favorite_card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          }
        ]
      }
      cards: {
        Row: {
          id: string
          slug: string
          name: string
          rarity: Database['public']['Enums']['rarity_type']
          power: number
          overall: number
          position: Database['public']['Enums']['position_type']
          image_path: string
          image_url: string | null
          sound_path: string
          audio_url: string | null
          collection: string
          limited: boolean
          release_type: Database['public']['Enums']['release_type']
          details: string | null
          created_at: string
          updated_at: string
          attackingPower: number
          defendingPower: number
          is_active: boolean
          available_in_standard_pool: boolean
          available_in_starter_pool: boolean
          hidden_from_recruit: boolean
          event_only: boolean
        }
        Insert: {
          id?: string
          slug: string
          name: string
          rarity: Database['public']['Enums']['rarity_type']
          power: number
          overall?: number
          position: Database['public']['Enums']['position_type']
          image_path: string
          image_url?: string | null
          sound_path: string
          audio_url?: string | null
          collection: string
          limited?: boolean
          release_type?: Database['public']['Enums']['release_type']
          details?: string | null
          created_at?: string
          updated_at?: string
          attackingPower?: number
          defendingPower?: number
          is_active?: boolean
          available_in_standard_pool?: boolean
          available_in_starter_pool?: boolean
          hidden_from_recruit?: boolean
          event_only?: boolean
        }
        Update: {
          id?: string
          slug?: string
          name?: string
          rarity?: Database['public']['Enums']['rarity_type']
          power?: number
          overall?: number
          position?: Database['public']['Enums']['position_type']
          image_path?: string
          image_url?: string | null
          sound_path?: string
          audio_url?: string | null
          collection?: string
          limited?: boolean
          release_type?: Database['public']['Enums']['release_type']
          details?: string | null
          created_at?: string
          updated_at?: string
          attackingPower?: number
          defendingPower?: number
          is_active?: boolean
          available_in_standard_pool?: boolean
          available_in_starter_pool?: boolean
          hidden_from_recruit?: boolean
          event_only?: boolean
        }
        Relationships: []
      }
      user_cards: {
        Row: {
          id: string
          user_id: string
          card_id: string
          obtained_at: string
          equipped: boolean
          locked: boolean
        }
        Insert: {
          id?: string
          user_id: string
          card_id: string
          obtained_at?: string
          equipped?: boolean
          locked?: boolean
        }
        Update: {
          id?: string
          user_id?: string
          card_id?: string
          obtained_at?: string
          equipped?: boolean
          locked?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "user_cards_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_cards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      squads: {
        Row: {
          id: string
          user_id: string
          formation: string
          gk: string | null
          lb: string | null
          cb1: string | null
          cb2: string | null
          rb: string | null
          dmf: string | null
          cmf1: string | null
          cmf2: string | null
          lwf: string | null
          cf: string | null
          rwf: string | null
          total_power: number
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          formation?: string
          gk?: string | null
          lb?: string | null
          cb1?: string | null
          cb2?: string | null
          rb?: string | null
          dmf?: string | null
          cmf1?: string | null
          cmf2?: string | null
          lwf?: string | null
          cf?: string | null
          rwf?: string | null
          total_power?: number
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          formation?: string
          gk?: string | null
          lb?: string | null
          cb1?: string | null
          cb2?: string | null
          rb?: string | null
          dmf?: string | null
          cmf1?: string | null
          cmf2?: string | null
          lwf?: string | null
          cf?: string | null
          rwf?: string | null
          total_power?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "squads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_gk_fkey"
            columns: ["gk"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_lb_fkey"
            columns: ["lb"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_cb1_fkey"
            columns: ["cb1"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_cb2_fkey"
            columns: ["cb2"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_rb_fkey"
            columns: ["rb"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_dmf_fkey"
            columns: ["dmf"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_cmf1_fkey"
            columns: ["cmf1"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_cmf2_fkey"
            columns: ["cmf2"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_lwf_fkey"
            columns: ["lwf"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_cf_fkey"
            columns: ["cf"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_rwf_fkey"
            columns: ["rwf"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          }
        ]
      }
      referrals: {
        Row: {
          id: string
          inviter_id: string
          invited_id: string
          verified: boolean
          reward_claimed: boolean
          created_at: string
          invited_ip: string | null
          inviter_ip: string | null
          anti_abuse_metadata: Json
        }
        Insert: {
          id?: string
          inviter_id: string
          invited_id: string
          verified?: boolean
          reward_claimed?: boolean
          created_at?: string
          invited_ip?: string | null
          inviter_ip?: string | null
          anti_abuse_metadata?: Json
        }
        Update: {
          id?: string
          inviter_id?: string
          invited_id?: string
          verified?: boolean
          reward_claimed?: boolean
          created_at?: string
          invited_ip?: string | null
          inviter_ip?: string | null
          anti_abuse_metadata?: Json
        }
        Relationships: [
          {
            foreignKeyName: "referrals_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_invited_id_fkey"
            columns: ["invited_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      battle_records: {
        Row: {
          id: string
          attacker_id: string
          defender_id: string
          attacker_username: string
          defender_username: string
          attacker_snapshot: Json
          defender_snapshot: Json
          attacker_score: number
          defender_score: number
          status: string
          result: string
          slots: Json
          created_at: string
        }
        Insert: {
          id?: string
          attacker_id: string
          defender_id: string
          attacker_username: string
          defender_username: string
          attacker_snapshot: Json
          defender_snapshot: Json
          attacker_score?: number
          defender_score?: number
          status?: string
          result: string
          slots: Json
          created_at?: string
        }
        Update: {
          id?: string
          attacker_id?: string
          defender_id?: string
          attacker_username?: string
          defender_username?: string
          attacker_snapshot?: Json
          defender_snapshot?: Json
          attacker_score?: number
          defender_score?: number
          status?: string
          result?: string
          slots?: Json
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "battle_records_attacker_id_fkey"
            columns: ["attacker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_records_defender_id_fkey"
            columns: ["defender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      battle_shields: {
        Row: {
          user_id: string
          expires_at: string
        }
        Insert: {
          user_id: string
          expires_at: string
        }
        Update: {
          user_id?: string
          expires_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "battle_shields_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      battle_logs: {
        Row: {
          id: string
          battle_id: string
          message: string
          created_at: string
        }
        Insert: {
          id?: string
          battle_id: string
          message: string
          created_at?: string
        }
        Update: {
          id?: string
          battle_id?: string
          message?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "battle_logs_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "battle_records"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_matchmaking_opponents: {
        Args: {
          p_user_id: string
        }
        Returns: Json
      }
      create_pvp_battle: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      resolve_username_to_email: {
        Args: {
          p_username: string
        }
        Returns: string | null
      }
      draw_starter_card_transaction: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      draw_card_pack: {
        Args: {
          p_user_id: string
          p_banner: string
        }
        Returns: Json
      }
      update_squad_lineup: {
        Args: {
          p_squad_id: string
          p_gk?: string | null
          p_lb?: string | null
          p_cb1?: string | null
          p_cb2?: string | null
          p_rb?: string | null
          p_dmf?: string | null
          p_cmf1?: string | null
          p_cmf2?: string | null
          p_lwf?: string | null
          p_cf?: string | null
          p_rwf?: string | null
          p_total_power?: number
        }
        Returns: boolean
      }
      validate_referral_code: {
        Args: {
          p_code: string
        }
        Returns: Json
      }
      apply_referral_code: {
        Args: {
          p_referee_id: string
          p_code: string
        }
        Returns: Json
      }
      verify_referral: {
        Args: {
          p_referee_id: string
        }
        Returns: Json
      }
      claim_invite_milestone: {
        Args: {
          p_milestone: number
        }
        Returns: Json
      }
      claim_daily_reward_transaction: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      claim_mission_reward_transaction: {
        Args: {
          p_mission_id: string
        }
        Returns: Json
      }
      release_user_card: {
        Args: {
          p_user_card_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      rarity_type: 'white' | 'bronze' | 'silver' | 'gold' | 'black' | 'legend'
      position_type: 'gk' | 'lb' | 'cb' | 'rb' | 'dmf' | 'cmf' | 'lwf' | 'cf' | 'rwf'
      release_type: 'standard' | 'promo' | 'seasonal' | 'limited'
    }
  }
}
