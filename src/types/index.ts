// ============================================================
// DER DRITTE – Type Definitions
// ============================================================

// ---- Database Enums ----

export type RoomStatus = 'waiting' | 'active' | 'paused' | 'closed';
export type ParticipantRole = 'participant_a' | 'participant_b';
export type ThreadScope = 'private_a' | 'private_b' | 'shared';
export type SenderType = 'user' | 'mediator';
export type EssenceKind = 'needs' | 'summary' | 'hot_topics' | 'agreements' | 'bridge' | 'post_conflict_summary';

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
  created_at: string;
  updated_at: string;
}

export interface RoomParticipant {
  id: string;
  room_id: string;
  user_id: string;
  role: ParticipantRole;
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
  escalation?: 'hotline_referral';
  alert_delivery?: 'skipped' | 'sent' | 'failed';
  safety_incident_id?: string;
}

// ---- Mediation Engine Types ----

export type MediationMode = 'PRIVATE_CLARIFY' | 'SHARED_BRIDGE' | 'DEESCALATE_REWRITE';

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

// ---- Navigation Types ----

export type RootStackParamList = {
  Auth: undefined;
  Home: undefined;
  Legal: undefined;
  LegalWebView: { url: string; title: string };
  Settings: undefined;
  LanguagePicker: undefined;
  Paywall: undefined;
  PasswordReset: undefined;
  RoomSetup: undefined;
  JoinRoom: { invite_code?: string } | undefined;
  PrivateRoom: { room_id: string; thread_id: string };
  SharedRoom: { room_id: string; thread_id: string };
  RoomOverview: { room_id: string };
};
