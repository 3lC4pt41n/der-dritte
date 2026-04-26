import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import type { MediationTurnLog } from '../mediation-flow.ts';
import {
  logMediationTurn,
  resetMediationTurnTestHooks,
  resolveMediationTurnDistinctId,
  setMediationTurnCaptureEventForTest,
  setMediationTurnLoggerForTest,
} from '../mediation-flow.ts';

function baseLog(overrides: Partial<MediationTurnLog> = {}): MediationTurnLog {
  return {
    room_id: 'room-123',
    scope: 'shared',
    mode: 'SHARED_BRIDGE',
    prompt_version: 'shared_bridge:v2.1',
    safety_flag: 'none',
    asymmetry_flag: 'none',
    essence_card_created: true,
    intensity_level: 'medium',
    intensity_signals: ['raised_tone'],
    ...overrides,
  };
}

Deno.test('logMediationTurn sends one PostHog mediation_turn event with log properties', () => {
  const events: Array<{ distinctId: string; event: string; properties?: Record<string, unknown> }> = [];
  const logs: string[] = [];

  setMediationTurnLoggerForTest((message) => logs.push(message));
  setMediationTurnCaptureEventForTest((event) => events.push(event));

  try {
    const log = baseLog();
    logMediationTurn(log, 'user-123');

    assertEquals(events.length, 1);
    assertEquals(events[0].distinctId, 'user-123');
    assertEquals(events[0].event, 'mediation_turn');
    assertEquals(events[0].properties, {
      ...log,
      source: 'edge_mediate',
    });
    assertEquals(logs.length, 1);
    assert(logs[0].startsWith('[mediation-turn-log] '));
  } finally {
    resetMediationTurnTestHooks();
  }
});

Deno.test('logMediationTurn does not throw if PostHog capture throws', () => {
  const logs: string[] = [];
  const originalWarn = console.warn;

  setMediationTurnLoggerForTest((message) => logs.push(message));
  setMediationTurnCaptureEventForTest(() => {
    throw new Error('network failed');
  });
  console.warn = () => undefined;

  try {
    logMediationTurn(baseLog(), 'user-123');
    assertEquals(logs.length, 1);
  } finally {
    console.warn = originalWarn;
    resetMediationTurnTestHooks();
  }
});

Deno.test('resolveMediationTurnDistinctId falls back to room id and edge anonymous', () => {
  assertEquals(resolveMediationTurnDistinctId(baseLog(), undefined), 'room-123');
  assertEquals(resolveMediationTurnDistinctId(baseLog({ room_id: '  ' }), ''), 'edge-anonymous');
});

Deno.test('logMediationTurn preserves Supabase Edge log backup prefix', () => {
  const logs: string[] = [];

  setMediationTurnLoggerForTest((message) => logs.push(message));
  setMediationTurnCaptureEventForTest(() => undefined);

  try {
    const log = baseLog({ room_id: 'room-backup' });
    logMediationTurn(log, null);

    assertEquals(logs.length, 1);
    assert(logs[0].startsWith('[mediation-turn-log] '));
    assertEquals(JSON.parse(logs[0].replace('[mediation-turn-log] ', '')), log);
  } finally {
    resetMediationTurnTestHooks();
  }
});
