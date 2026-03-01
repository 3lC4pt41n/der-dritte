// ============================================================
// DER DRITTE – Essence Database Queries
// ============================================================

import { supabase } from '../supabase';
import type { Essence, EssenceKind } from '../../types';

// ---- Essenzen eines Raums laden ----

export async function getEssences(
  roomId: string,
  userId?: string
): Promise<Essence[]> {
  let query = supabase
    .from('essences')
    .select('*')
    .eq('room_id', roomId)
    .order('version', { ascending: false });

  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

// ---- Neueste Essenz eines bestimmten Typs ----

export async function getLatestEssence(
  roomId: string,
  kind: EssenceKind,
  userId?: string
): Promise<Essence | null> {
  let query = supabase
    .from('essences')
    .select('*')
    .eq('room_id', roomId)
    .eq('kind', kind)
    .order('version', { ascending: false })
    .limit(1);

  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data?.[0] || null;
}

// ---- Essenz erstellen oder aktualisieren ----

export async function upsertEssence(
  roomId: string,
  kind: EssenceKind,
  content: string,
  userId?: string
): Promise<Essence> {
  // Aktuelle Version ermitteln
  const latest = await getLatestEssence(roomId, kind, userId || undefined);
  const newVersion = latest ? latest.version + 1 : 1;

  const payload: Record<string, unknown> = {
    room_id: roomId,
    kind,
    content,
    version: newVersion,
  };

  if (userId) {
    payload.user_id = userId;
  }

  const { data, error } = await supabase
    .from('essences')
    .insert(payload)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ---- Realtime Subscription fuer Essenz-Updates ----

export function subscribeToEssences(
  roomId: string,
  onEssence: (essence: Essence) => void
) {
  const channel = supabase
    .channel(`essences:${roomId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'essences',
        filter: `room_id=eq.${roomId}`,
      },
      (payload) => {
        onEssence(payload.new as Essence);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
