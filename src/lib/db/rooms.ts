// ============================================================
// DER DRITTE – Room Database Queries
// ============================================================

import { supabase } from '../supabase';
import type { Room, RoomWithParticipants, RoomState, Thread, ParticipantRole, RelationshipType, TransitionMode } from '../../types';

export type JoinRoomErrorCode = 'not_found' | 'already_active' | 'already_joined' | 'own_room' | 'unknown';

export function normalizeInviteCode(inviteCode: string): string {
  return inviteCode
    .trim()
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
}

export class JoinRoomError extends Error {
  code: JoinRoomErrorCode;

  constructor(code: JoinRoomErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'JoinRoomError';
  }
}

// ---- Raum erstellen ----

export async function createRoom(title?: string, relationshipType: RelationshipType = 'partner'): Promise<Room> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Nicht eingeloggt');

  const { data: room, error } = await supabase
    .from('rooms')
    .insert({ created_by: user.id, title, relationship_type: relationshipType })
    .select()
    .single();

  if (error) throw error;

  // Ersteller wird automatisch Participant A
  const { error: participantError } = await supabase.from('room_participants').insert({
    room_id: room.id,
    user_id: user.id,
    role: 'participant_a' as ParticipantRole,
  });

  if (participantError) throw participantError;

  return room;
}

// ---- Raum beitreten via Einladungscode ----

export async function joinRoom(inviteCode: string): Promise<Room> {
  const normalizedCode = normalizeInviteCode(inviteCode);

  if (!normalizedCode) {
    throw new JoinRoomError('not_found', 'Invite code is empty');
  }

  // Use RPC to join room transactionally (bypasses RLS issues)
  const { data: roomId, error } = await supabase.rpc('join_room_by_code', {
    p_invite_code: normalizedCode,
  });

  if (error) {
    const message = error.message || 'Join room failed';
    const normalized = message.toLowerCase();

    // Backward compatibility for older DB function variants with ambiguous wording.
    if (normalized.includes('not found or already active')) {
      throw new JoinRoomError('unknown', message);
    }

    if (normalized.includes('already joined')) {
      throw new JoinRoomError('already_joined', message);
    }
    if (normalized.includes('cannot join your own room')) {
      throw new JoinRoomError('own_room', message);
    }
    if (normalized.includes('room not found')) {
      throw new JoinRoomError('not_found', message);
    }
    if (normalized.includes('already active')) {
      throw new JoinRoomError('already_active', message);
    }
    if (normalized.includes('not found')) {
      throw new JoinRoomError('not_found', message);
    }

    throw new JoinRoomError('unknown', message);
  }

  // Load the room data after joining
  const { data: room, error: roomError } = await supabase.from('rooms').select('*').eq('id', roomId).single();

  if (roomError || !room) {
    throw new JoinRoomError('unknown', 'Room could not be loaded');
  }
  return room;
}

// ---- Eigene Raeume laden ----

export async function getMyRooms(): Promise<RoomWithParticipants[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Nicht eingeloggt');

  // Alle Raeume, an denen der User teilnimmt
  const { data: participations, error: partError } = await supabase.from('room_participants').select('room_id').eq('user_id', user.id);

  if (partError) throw partError;
  if (!participations?.length) return [];

  const roomIds = participations.map((p) => p.room_id);

  const { data: rooms, error: roomError } = await supabase
    .from('rooms')
    .select('*')
    .in('id', roomIds)
    .order('updated_at', { ascending: false });

  if (roomError) throw roomError;

  const roomsList = rooms || [];
  const roomsWithDetails = await Promise.all(
    roomsList.map(async (room) => {
      const [{ data: participants }, { data: threads }] = await Promise.all([
        supabase.from('room_participants').select('*, profile:profiles(*)').eq('room_id', room.id),
        supabase.from('threads').select('*').eq('room_id', room.id),
      ]);

      return {
        ...room,
        participants: participants || [],
        threads: threads || [],
      };
    }),
  );

  return roomsWithDetails;
}

// ---- Einzelnen Raum laden ----

export async function getRoom(roomId: string): Promise<RoomWithParticipants> {
  const { data: room, error } = await supabase.from('rooms').select('*').eq('id', roomId).single();

  if (error) throw error;

  const [{ data: participants }, { data: threads }] = await Promise.all([
    supabase.from('room_participants').select('*, profile:profiles(*)').eq('room_id', roomId),
    supabase.from('threads').select('*').eq('room_id', roomId),
  ]);

  return {
    ...room,
    participants: participants || [],
    threads: threads || [],
  };
}

// ---- Eigene Rolle im Raum ----

export async function getMyRole(roomId: string): Promise<ParticipantRole | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase.from('room_participants').select('role').eq('room_id', roomId).eq('user_id', user.id).single();

  return data?.role || null;
}

// ---- Thread fuer bestimmten Scope finden ----

export async function getThread(roomId: string, scope: string): Promise<Thread | null> {
  const { data } = await supabase.from('threads').select('*').eq('room_id', roomId).eq('scope', scope).single();

  return data;
}

// ---- Room State (readable partner/readiness via security-definer view) ----

export async function getRoomState(roomId: string): Promise<RoomState | null> {
  const { data, error } = await supabase.from('room_state_view').select('*').eq('room_id', roomId).maybeSingle();

  if (error) {
    console.error('getRoomState failed:', error);
    return null;
  }

  return data as RoomState | null;
}

// ---- Three-Stage Room RPCs ----

export async function setReadyForSharedRoom(roomId: string, ready: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_ready_for_shared_room', {
    p_room_id: roomId,
    p_ready: ready,
  });

  if (error) throw error;
}

export async function activateSharedRoom(roomId: string): Promise<{ status: string; transition_mode: TransitionMode | null }> {
  const { data, error } = await supabase.rpc('activate_shared_room', {
    p_room_id: roomId,
  });

  if (error) throw error;
  return data as { status: string; transition_mode: TransitionMode | null };
}

export async function pauseRoom(roomId: string): Promise<{ status: string; previous_status: string }> {
  const { data, error } = await supabase.rpc('pause_room', {
    p_room_id: roomId,
  });

  if (error) throw error;
  return data as { status: string; previous_status: string };
}

export async function resumeRoom(roomId: string): Promise<{ status: string }> {
  const { data, error } = await supabase.rpc('resume_room', {
    p_room_id: roomId,
  });

  if (error) throw error;
  return data as { status: string };
}
