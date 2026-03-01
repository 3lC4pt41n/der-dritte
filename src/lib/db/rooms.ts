// ============================================================
// DER DRITTE – Room Database Queries
// ============================================================

import { supabase } from '../supabase';
import type {
  Room,
  RoomWithParticipants,
  RoomParticipant,
  Thread,
  ParticipantRole,
} from '../../types';

// ---- Raum erstellen ----

export async function createRoom(title?: string): Promise<Room> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Nicht eingeloggt');

  const { data: room, error } = await supabase
    .from('rooms')
    .insert({ created_by: user.id, title })
    .select()
    .single();

  if (error) throw error;

  // Ersteller wird automatisch Participant A
  await supabase.from('room_participants').insert({
    room_id: room.id,
    user_id: user.id,
    role: 'participant_a' as ParticipantRole,
  });

  return room;
}

// ---- Raum beitreten via Einladungscode ----

export async function joinRoom(inviteCode: string): Promise<Room> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Nicht eingeloggt');

  // Raum finden
  const { data: room, error: roomError } = await supabase
    .from('rooms')
    .select()
    .eq('invite_code', inviteCode.toLowerCase().trim())
    .eq('status', 'waiting')
    .single();

  if (roomError || !room) throw new Error('Einladungscode nicht gefunden oder Raum bereits aktiv');

  // Pruefen ob schon beigetreten
  const { data: existing } = await supabase
    .from('room_participants')
    .select()
    .eq('room_id', room.id)
    .eq('user_id', user.id)
    .single();

  if (existing) throw new Error('Du bist diesem Raum bereits beigetreten');

  // Als Participant B beitreten
  const { error: joinError } = await supabase
    .from('room_participants')
    .insert({
      room_id: room.id,
      user_id: user.id,
      role: 'participant_b' as ParticipantRole,
    });

  if (joinError) throw joinError;

  // Raum aktivieren → Trigger erstellt Threads
  await supabase
    .from('rooms')
    .update({ status: 'active' })
    .eq('id', room.id);

  return room;
}

// ---- Eigene Raeume laden ----

export async function getMyRooms(): Promise<RoomWithParticipants[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Nicht eingeloggt');

  // Alle Raeume, an denen der User teilnimmt
  const { data: participations, error: partError } = await supabase
    .from('room_participants')
    .select('room_id')
    .eq('user_id', user.id);

  if (partError) throw partError;
  if (!participations?.length) return [];

  const roomIds = participations.map((p) => p.room_id);

  const { data: rooms, error: roomError } = await supabase
    .from('rooms')
    .select('*')
    .in('id', roomIds)
    .order('updated_at', { ascending: false });

  if (roomError) throw roomError;

  // Teilnehmer und Threads fuer jeden Raum laden
  const result: RoomWithParticipants[] = [];

  for (const room of rooms || []) {
    const { data: participants } = await supabase
      .from('room_participants')
      .select('*, profile:profiles(*)')
      .eq('room_id', room.id);

    const { data: threads } = await supabase
      .from('threads')
      .select('*')
      .eq('room_id', room.id);

    result.push({
      ...room,
      participants: participants || [],
      threads: threads || [],
    });
  }

  return result;
}

// ---- Einzelnen Raum laden ----

export async function getRoom(roomId: string): Promise<RoomWithParticipants> {
  const { data: room, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .single();

  if (error) throw error;

  const { data: participants } = await supabase
    .from('room_participants')
    .select('*, profile:profiles(*)')
    .eq('room_id', roomId);

  const { data: threads } = await supabase
    .from('threads')
    .select('*')
    .eq('room_id', roomId);

  return {
    ...room,
    participants: participants || [],
    threads: threads || [],
  };
}

// ---- Eigene Rolle im Raum ----

export async function getMyRole(
  roomId: string
): Promise<ParticipantRole | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('room_participants')
    .select('role')
    .eq('room_id', roomId)
    .eq('user_id', user.id)
    .single();

  return data?.role || null;
}

// ---- Thread fuer bestimmten Scope finden ----

export async function getThread(
  roomId: string,
  scope: string
): Promise<Thread | null> {
  const { data } = await supabase
    .from('threads')
    .select('*')
    .eq('room_id', roomId)
    .eq('scope', scope)
    .single();

  return data;
}
