// ============================================================
// DER DRITTE – useRoom Hook
// ============================================================

import { useState, useEffect, useCallback } from 'react';
import { getRoom, getMyRole } from '../lib/db/rooms';
import { supabase } from '../lib/supabase';
import type { RoomWithParticipants, ParticipantRole } from '../types';
import { getErrorMessage } from '../lib/errors';

export function useRoom(roomId: string | null) {
  const [room, setRoom] = useState<RoomWithParticipants | null>(null);
  const [myRole, setMyRole] = useState<ParticipantRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRoom = useCallback(async () => {
    if (!roomId) return;
    setLoading(true);
    try {
      const [roomData, role] = await Promise.all([getRoom(roomId), getMyRole(roomId)]);
      setRoom(roomData);
      setMyRole(role);
      setError(null);
    } catch (e: unknown) {
      setError(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  // Realtime: Room status changes
  useEffect(() => {
    if (!roomId) return;

    const channel = supabase
      .channel(`room:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${roomId}`,
        },
        () => {
          loadRoom();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, loadRoom]);

  return { room, myRole, loading, error, reload: loadRoom };
}
