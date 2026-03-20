// ============================================================
// DER DRITTE – Prompt Routing Matrix for /mediate
// ============================================================
// Centralizes room-status + scope based routing decisions.
// This keeps mode selection explicit and testable.
// ============================================================

import type { MediationMode, RoomStatus, SupportedLanguage } from './types.ts';
import { ERROR_MESSAGES } from './prompts/shared.ts';

interface RouteSelectionInput {
  roomStatus: RoomStatus;
  scope: 'private' | 'shared';
  isEscalating: boolean;
  language: SupportedLanguage;
  privateUserMessageCount?: number;
}

export interface RouteSelectionSuccess {
  ok: true;
  mode: MediationMode;
}

export interface RouteSelectionFailure {
  ok: false;
  status: number;
  error: string;
  mediatorMessage?: string;
}

export type RouteSelectionResult = RouteSelectionSuccess | RouteSelectionFailure;

export function isPrivateMode(mode: MediationMode): boolean {
  return mode === 'PRIVATE_INTAKE' || mode === 'PRIVATE_PREPARE_SHARED' || mode === 'DIAGNOSTIC_OUTCOME' || mode === 'PRIVATE_CLARIFY';
}

export function selectMediationMode(input: RouteSelectionInput): RouteSelectionResult {
  const { roomStatus, scope, isEscalating, language, privateUserMessageCount = 0 } = input;

  if (roomStatus === 'closed' || roomStatus === 'paused') {
    return {
      ok: false,
      status: 403,
      error: ERROR_MESSAGES[language].noAccess,
    };
  }

  if (scope === 'shared') {
    if (roomStatus !== 'shared_active' && roomStatus !== 'active') {
      return {
        ok: false,
        status: 409,
        error: ERROR_MESSAGES[language].invalidAction,
        mediatorMessage:
          language === 'de'
            ? 'Der gemeinsame Raum ist noch nicht aktiv. Bitte warte, bis beide Teilnehmenden bereit sind.'
            : 'The shared room is not yet active. Please wait until both participants are ready.',
      };
    }

    return {
      ok: true,
      mode: isEscalating ? 'DEESCALATE_REWRITE' : 'SHARED_BRIDGE',
    };
  }

  // Private scope routing by room stage
  if (roomStatus === 'waiting') {
    return {
      ok: true,
      mode: 'PRIVATE_INTAKE',
    };
  }

  if (privateUserMessageCount <= 2) {
    return {
      ok: true,
      mode: 'PRIVATE_INTAKE',
    };
  }

  if (roomStatus === 'private_phase' || roomStatus === 'ready_phase' || roomStatus === 'shared_active' || roomStatus === 'active') {
    return {
      ok: true,
      mode: 'PRIVATE_PREPARE_SHARED',
    };
  }

  // Should never happen with current enum, but keep a defensive fallback.
  return {
    ok: false,
    status: 422,
    error: ERROR_MESSAGES[language].invalidAction,
  };
}
