// ============================================================
// DER DRITTE – Mediation API Route
//
// Kann als Supabase Edge Function, Vercel Serverless Function,
// oder Express-Endpunkt deployed werden.
//
// Dieses Modul zeigt die Server-Logik.
// In Production: als Edge Function mit Supabase Service Key.
// ============================================================

import { createClient } from '@supabase/supabase-js';
import { mediate } from '../src/lib/mediation/engine';
import type {
  MediationContext,
  MediationMode,
  Message,
  Essence,
  ParticipantRole,
  ThreadScope,
} from '../src/types';

// ---- Supabase Service Client (Server-seitig, kein RLS) ----

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// ---- Request/Response Types ----

interface MediateRequest {
  room_id: string;
  thread_id: string;
  message: string;
  scope: 'private' | 'shared';
}

interface MediateResponse {
  mediator_message: string;
  suggested_rewrites?: string[];
  safety_flag?: boolean;
}

// ============================================================
// Main Handler
// ============================================================

export async function handleMediate(
  req: MediateRequest,
  userId: string
): Promise<MediateResponse> {
  const { room_id, thread_id, message, scope } = req;

  // 1. Berechtigung pruefen
  const { data: participant, error: authError } = await supabaseAdmin
    .from('room_participants')
    .select('role')
    .eq('room_id', room_id)
    .eq('user_id', userId)
    .single();

  if (authError || !participant) {
    throw new Error('Kein Zugriff auf diesen Raum');
  }

  const userRole = participant.role as ParticipantRole;

  // 2. Letzte Nachrichten laden
  const { data: recentMessages } = await supabaseAdmin
    .from('messages')
    .select('*')
    .eq('thread_id', thread_id)
    .order('created_at', { ascending: false })
    .limit(15);

  // 3. Essenzen laden (fuer Shared Bridge)
  let essences: MediationContext['essences'] = {};

  if (scope === 'shared') {
    // Essenzen beider Teilnehmer laden
    const { data: allEssences } = await supabaseAdmin
      .from('essences')
      .select('*')
      .eq('room_id', room_id)
      .order('version', { ascending: false });

    if (allEssences) {
      // Teilnehmer A und B identifizieren
      const { data: participants } = await supabaseAdmin
        .from('room_participants')
        .select('user_id, role')
        .eq('room_id', room_id);

      const userA = participants?.find((p) => p.role === 'participant_a');
      const userB = participants?.find((p) => p.role === 'participant_b');

      essences = {
        user_a: allEssences.filter((e: Essence) => e.user_id === userA?.user_id),
        user_b: allEssences.filter((e: Essence) => e.user_id === userB?.user_id),
        shared: allEssences.filter((e: Essence) => e.user_id === null),
      };
    }
  }

  // 4. Mediation-Modus bestimmen
  const mode: MediationMode =
    scope === 'private' ? 'PRIVATE_CLARIFY' : 'SHARED_BRIDGE';

  // 5. Kontext aufbauen
  const context: MediationContext = {
    mode,
    room_id,
    current_user_role: userRole,
    recent_messages: (recentMessages || []).reverse() as Message[],
    essences,
  };

  // 6. Mediation durchfuehren
  const result = await mediate(context, message, userId);

  // 7. Mediator-Nachricht in DB speichern
  await supabaseAdmin.from('messages').insert({
    thread_id,
    sender_type: 'mediator',
    content: result.mediator_message,
    metadata: {
      mode,
      safety_flag: result.safety_flag || false,
    },
  });

  // 8. Essenzen aktualisieren
  if (result.essence_updates?.length) {
    for (const update of result.essence_updates) {
      // Aktuelle Version ermitteln
      const { data: latest } = await supabaseAdmin
        .from('essences')
        .select('version')
        .eq('room_id', room_id)
        .eq('kind', update.kind)
        .eq('user_id', update.user_id || userId)
        .order('version', { ascending: false })
        .limit(1);

      const newVersion = latest?.[0] ? latest[0].version + 1 : 1;

      await supabaseAdmin.from('essences').insert({
        room_id,
        user_id: update.user_id || userId,
        kind: update.kind,
        content: update.content,
        version: newVersion,
      });
    }
  }

  return {
    mediator_message: result.mediator_message,
    suggested_rewrites: result.suggested_rewrites,
    safety_flag: result.safety_flag,
  };
}

// ============================================================
// Express-kompatible Route (Beispiel)
// ============================================================

/*
import express from 'express';
const router = express.Router();

router.post('/api/mediate', async (req, res) => {
  try {
    // User-ID aus Auth-Header / JWT extrahieren
    const authHeader = req.headers.authorization;
    const { data: { user } } = await supabaseAdmin.auth.getUser(
      authHeader?.replace('Bearer ', '')
    );

    if (!user) {
      return res.status(401).json({ error: 'Nicht authentifiziert' });
    }

    const result = await handleMediate(req.body, user.id);
    res.json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;
*/
