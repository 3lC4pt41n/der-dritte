// ============================================================
// DER DRITTE – Shared Types for /mediate Edge Function
// ============================================================

import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';
import type { RoomParticipantRole, ThreadScopeRecord } from './threadAccess.ts';

export type MediationMode =
  | 'PRIVATE_INTAKE'
  | 'PRIVATE_PREPARE_SHARED'
  | 'DIAGNOSTIC_OUTCOME'
  | 'SHARED_BRIDGE'
  | 'DEESCALATE_REWRITE'
  // Legacy mode value persisted in older rows.
  | 'PRIVATE_CLARIFY';

export type RoomStatus =
  | 'waiting'
  | 'private_phase'
  | 'ready_phase'
  | 'shared_active'
  | 'active'
  | 'paused'
  | 'closed'
  | 'terminated_safety';

export type SupportedLanguage =
  | 'de'
  | 'en'
  | 'el'
  | 'sq'
  | 'ro'
  | 'bg'
  | 'es'
  | 'fr'
  | 'it'
  | 'ru'
  | 'pt'
  | 'tr'
  | 'ar'
  | 'he'
  | 'hi'
  | 'bn'
  | 'ja'
  | 'ko'
  | 'zh'
  | 'id'
  | 'fa'
  | 'ur'
  | 'nl'
  | 'da'
  | 'pl'
  | 'uk';
export type SafetyEscalation = 'hotline_referral' | 'human_referral' | 'distress_pause';
export type RelationshipType = 'cofounder' | 'work' | 'friends' | 'partner' | 'family';
export type IntensityLevel = 'low' | 'medium' | 'high' | 'critical';
export type TransitionMode = 'LIVE_SHARED' | 'ASYNC_SHARED' | 'SAFE_FRAME_REFERRAL' | 'SHARED';
export type SharedMode = 'sync' | 'async';
export type MessageVisibility = 'direct' | 'mediated';
export type ConflictType =
  | 'coordination'
  | 'expectation_gap'
  | 'trust_break'
  | 'power_asymmetry'
  | 'value_conflict'
  | 'life_design'
  | 'resource_constraint';
export type ConflictFrame = 'A' | 'B' | 'C';
export type ConflictConfidence = 'low' | 'medium' | 'high';
export type IntensityTrend = 'escalating' | 'stable' | 'deescalating';
export type AssistantMessagePhase = 'final_answer' | 'commentary' | 'barrier_ack' | 'memory_context';

export type SafetyAlertDelivery = 'skipped' | 'sent' | 'failed';

// R3: Added 'gfk_private' for migrated private essence extraction (GFK format)
export type EssenceKind = 'needs' | 'summary' | 'hot_topics' | 'gfk_private' | 'agreements' | 'bridge' | 'post_conflict_summary';

export type EdgeSupabaseClient = SupabaseClient;

export interface MediationRequestBody {
  room_id: string;
  thread_id: string;
  message: string;
  scope: 'private' | 'shared';
  language?: string;
  action?:
    | 'mediate'
    | 'translate'
    | 'bootstrap_private'
    | 'bootstrap_shared'
    | 'send_shared'
    | 'generate_essence'
    | 'confirm_contract'
    | 'get_contract';
  message_id?: string;
  /** R6 A/B-Test: 'treatment' enables memory, 'control' disables it */
  memory_ab_group?: string;
}

export interface IntensityAssessment {
  level: IntensityLevel;
  signals: string[];
  deep_process_active: boolean;
  asymmetry_detected: boolean;
  escalation_trail_count: number;
  conflict_classification: ConflictClassification;
}

export interface ConflictClassification {
  primary: ConflictType;
  secondary: ConflictType | null;
  confidence: ConflictConfidence;
  evidence: string[];
  frame: ConflictFrame;
}

export interface IntensityTrailEntry {
  turn: number;
  level: IntensityLevel;
  score: number;
}

export interface IntensityTrail {
  history: IntensityTrailEntry[];
  trend: IntensityTrend;
  peak: IntensityLevel;
  sustained_high_turns: number;
}

export interface TransitionDecision {
  mode: TransitionMode;
  reason: string;
  prompt_overrides: {
    max_tokens?: number;
    bridge_strategy?: 'standard' | 'two_step' | 'frame_only';
    word_limit?: number;
  };
  intensity_assessment: IntensityAssessment;
  intensity_trail: IntensityTrail;
}

export interface ThreadMessageRow {
  sender_type: 'user' | 'mediator';
  sender_user_id?: string | null;
  target_user_id?: string | null;
  content: string;
  metadata?: {
    mode?: MediationMode;
    is_translation?: boolean;
    is_paraphrase?: boolean;
    bilingual?: boolean;
    language?: SupportedLanguage;
    has_concrete_step?: boolean;
    phase?: AssistantMessagePhase;
  } | null;
}

export interface RoomParticipantRow {
  user_id: string;
  role: RoomParticipantRole;
}

export interface EssenceRow {
  user_id: string | null;
  content: string;
  version: number;
}

export interface ParticipantWithLanguage {
  user_id: string;
  role: RoomParticipantRole;
  language: SupportedLanguage;
}

export interface RoomParticipantLanguageRow {
  user_id: string;
  role: RoomParticipantRole;
  profiles: { language: string | null } | Array<{ language: string | null }> | null;
}

export interface ThreadAccessRow {
  id: string;
  room_id: string;
  scope: ThreadScopeRecord;
}

export interface MessageForTranslationRow {
  id: string;
  thread_id: string;
  sender_type: 'user' | 'mediator';
  sender_user_id: string | null;
  content: string;
}

export interface SafetyAlertPayload {
  event: 'safety_incident.created';
  incident_id: string;
  room_id: string;
  thread_id: string;
  user_id: string;
  scope: 'private' | 'shared';
  language: SupportedLanguage;
  escalation: 'hotline_referral';
  matched_pattern: string;
  message_excerpt: string;
  reported_at: string;
}

export interface SafetyAlertResult {
  delivery: SafetyAlertDelivery;
  attemptedAt: string;
  statusCode?: number;
  error?: string;
}

export interface SharedEssencePayload {
  agreements?: string;
  bridge?: string;
}

export interface PostConflictSummaryPayload {
  post_conflict_summary?: string;
}

// ── R6: Session-übergreifendes Gedächtnis ──

export type UserMemoryKind = 'conflict_pattern' | 'emotional_signature' | 'communication_style' | 'growth_moment' | 'safety_profile';

export type DyadMemoryKind = 'recurring_topic' | 'interaction_pattern' | 'breakthrough' | 'shared_need' | 'resolution_strategy';

export type DyadVisibility = 'both' | 'mediator_only' | string; // string = UUID for single-user visibility

export type MemoryConfidence = 'low' | 'medium' | 'high';

export interface UserMemoryRow {
  id: string;
  user_id: string;
  kind: UserMemoryKind;
  content: Record<string, unknown>;
  source_room_id: string | null;
  confidence: MemoryConfidence;
  version: number;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DyadMemoryRow {
  id: string;
  user_a_id: string;
  user_b_id: string;
  kind: DyadMemoryKind;
  content: Record<string, unknown>;
  source_room_id: string | null;
  confidence: MemoryConfidence;
  version: number;
  visible_to: DyadVisibility;
  asymmetry_context: boolean;
  created_at: string;
  updated_at: string;
}

export interface MemoryContext {
  userMemories: UserMemoryRow[];
  dyadMemories: DyadMemoryRow[];
  safetyProfile: UserMemoryRow | null;
  formatted: string;
}
