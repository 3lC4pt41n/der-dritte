// ============================================================
// DER DRITTE – Essence Database Queries
// ============================================================

import { supabase } from '../supabase';
import type { Essence, EssenceCard, EssenceKind } from '../../types';

// ---- Essenzen eines Raums laden ----

export async function getEssences(roomId: string, userId?: string): Promise<Essence[]> {
  let query = supabase.from('essences').select('*').eq('room_id', roomId).order('version', { ascending: false });

  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

// ---- Neueste Essenz eines bestimmten Typs ----

export async function getLatestEssence(roomId: string, kind: EssenceKind, userId?: string): Promise<Essence | null> {
  let query = supabase.from('essences').select('*').eq('room_id', roomId).eq('kind', kind).order('version', { ascending: false }).limit(1);

  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data?.[0] || null;
}

// ---- Essenz erstellen oder aktualisieren ----

export async function upsertEssence(roomId: string, kind: EssenceKind, content: string, userId?: string): Promise<Essence> {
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

  const { data, error } = await supabase.from('essences').insert(payload).select().single();

  if (error) throw error;
  return data;
}

// ---- Realtime Subscription fuer Essenz-Updates ----

export function subscribeToEssences(roomId: string, onEssence: (essence: Essence) => void) {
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
      },
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

// ---- GFK Essence Cards (via security-definer view) ----

export async function getEssenceCards(roomId: string): Promise<EssenceCard[]> {
  const { data, error } = await supabase
    .from('essence_cards_view')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

// ---- Essenz-Card-Felder aktualisieren (via RPC, da View read-only) ----

export async function updateEssenceCardFields(
  cardId: string,
  fields: { observation?: string; my_feelings?: string; my_needs?: string },
): Promise<void> {
  const { error } = await supabase.rpc('update_essence_card_fields', {
    p_card_id: cardId,
    p_observation: fields.observation ?? null,
    p_my_feelings: fields.my_feelings ?? null,
    p_my_needs: fields.my_needs ?? null,
  });

  if (error) throw error;
}

export function subscribeToEssenceCards(roomId: string, onCard: (card: EssenceCard) => void) {
  // Subscribe to room-scoped events instead of the base table.
  // This keeps the client on one consistent realtime surface.
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  interface RoomEventPayload {
    event_type?: string;
    payload?: {
      essence_card_id?: string;
      trigger_phase?: string;
    } | null;
  }

  const channel = supabase
    .channel(`room_events:essence_cards:${roomId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'room_events',
        filter: `room_id=eq.${roomId}`,
      },
      (payload) => {
        const eventRow = payload.new as RoomEventPayload;
        if (eventRow.event_type !== 'essence_card_created') {
          return;
        }

        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          void getEssenceCards(roomId).then((cards) => {
            if (cards.length > 0) {
              onCard(cards[0]);
            }
          });
        }, 500);
      },
    )
    .subscribe();

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    supabase.removeChannel(channel);
  };
}
