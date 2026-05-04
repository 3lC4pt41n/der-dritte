// ============================================================
// DER DRITTE – Type Definitions
// ============================================================

// ---- Database Enums ----

export type RoomStatus =
  | 'waiting'
  | 'private_phase'
  | 'ready_phase'
  | 'shared_active'
  | 'active'
  | 'paused'
  | 'closed'
  | 'terminated_safety';
export type ParticipantRole = 'participant_a' | 'participant_b';
export type ThreadScope = 'private_a' | 'private_b' | 'shared';
export type SenderType = 'user' | 'mediator';
export type EssenceKind = 'needs' | 'summary' | 'hot_topics' | 'agreements' | 'bridge' | 'post_conflict_summary';
export type RelationshipType = 'cofounder' | 'work' | 'friends' | 'partner' | 'family';
export type IntensityLevel = 'low' | 'medium' | 'high' | 'critical';
export type TransitionMode = 'LIVE_SHARED' | 'ASYNC_SHARED' | 'SAFE_FRAME_REFERRAL';

export interface IntensityAssessment {
  level: IntensityLevel;
  signals: string[];
  deep_process_active: boolean;
  asymmetry_detected: boolean;
  escalation_trail_count: number;
  shielded?: boolean;
}

// ---- Database Models ----

export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  language?: string;
  created_at: string;
  updated_at: string;
}

export interface Room {
  id: string;
  created_by: string | null;
  status: RoomStatus;
  title: string | null;
  invite_code: string;
  relationship_type: RelationshipType;
  transition_mode: TransitionMode | null;
  intensity_assessment: IntensityAssessment | null;
  created_at: string;
  updated_at: string;
}

export interface RoomParticipant {
  id: string;
  room_id: string;
  user_id: string;
  role: ParticipantRole;
  ready_for_shared_room: boolean;
  joined_at: string;
}

export interface Thread {
  id: string;
  room_id: string;
  scope: ThreadScope;
  created_at: string;
}

export interface Message {
  id: string;
  thread_id: string;
  sender_type: SenderType;
  sender_user_id: string | null;
  target_user_id?: string | null;
  content: string;
  metadata: Record<string, unknown>;
  created_at: string;
  /** Shared Room v2: per-message gate result — 'direct' or 'mediated' */
  visibility?: 'direct' | 'mediated' | null;
}

export interface Essence {
  id: string;
  room_id: string;
  user_id: string | null;
  kind: EssenceKind;
  content: string;
  version: number;
  created_at: string;
}

// ---- App-Level Types ----

export interface RoomWithParticipants extends Room {
  participants: (RoomParticipant & { profile: Profile })[];
  threads: Thread[];
}

export interface MediationRequest {
  room_id: string;
  thread_scope: ThreadScope;
  user_message: string;
}

export interface MediationResponse {
  mediator_message: string;
  essence_updates?: Partial<Essence>[];
  suggested_rewrites?: string[];
  safety_flag?: boolean;
  escalation?: 'hotline_referral' | 'human_referral' | 'distress_pause';
  alert_delivery?: 'skipped' | 'sent' | 'failed';
  safety_incident_id?: string;
  founder_boundary?: boolean;
  matched_pattern?: string;
  transition_mode?: TransitionMode;
  intensity_assessment?: IntensityAssessment | null;
  transfer_preview?: string | null;
}

// ---- Mediation Engine Types ----

export type MediationMode = 'PRIVATE_INTAKE' | 'PRIVATE_PREPARE_SHARED' | 'SHARED_BRIDGE' | 'DEESCALATE_REWRITE' | 'PRIVATE_CLARIFY';

export interface MediationContext {
  mode: MediationMode;
  room_id: string;
  current_user_role: ParticipantRole;
  recent_messages: Message[];
  essences: {
    user_a?: Essence[];
    user_b?: Essence[];
    shared?: Essence[];
  };
}

// ---- GFK Essence Card Types ----

export type EssenceTriggerPhase = 'after_private' | 'after_shared' | 'manual';

export interface EssenceCard {
  id: string;
  room_id: string;
  created_at: string;
  trigger_phase: EssenceTriggerPhase;
  observation: string;
  my_feelings: string | null;
  my_needs: string | null;
  common_ground: string | null;
  next_step: string | null;
  safe_frame_reason: string | null;
}

// ---- Room State View (readable partner state) ----

export interface RoomState {
  room_id: string;
  status: RoomStatus;
  invite_code: string;
  relationship_type: RelationshipType;
  transition_mode: TransitionMode | null;
  intensity_assessment: IntensityAssessment | null;
  my_ready: boolean;
  my_role: ParticipantRole;
  partner_joined: boolean;
  partner_ready: boolean;
  partner_role: ParticipantRole | null;
  partner_display_name: string | null;
}

// ---- Navigation Types ----

export type RootStackParamList = {
  Auth: undefined;
  Home: undefined;
  Legal: undefined;
  Settings: undefined;
  LanguagePicker: undefined;
  Paywall: undefined;
  PasswordReset: undefined;
  RoomSetup: undefined;
  JoinRoom: { invite_code?: string } | undefined;
  PrivateRoom: { room_id: string; thread_id: string };
  SharedRoom: { room_id: string; thread_id: string };
  RoomOverview: { room_id: string };
  EssenceTimeline: { room_id: string };
  MemoryInsight: undefined;
};
