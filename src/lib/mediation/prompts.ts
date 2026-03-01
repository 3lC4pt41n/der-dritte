// ============================================================
// DER DRITTE – Mediation Prompts (i18n)
// ============================================================

import i18n from '../../i18n';

// Lokalisierte Prompts basierend auf aktueller Sprache
export const getSystemIdentity = (): string => i18n.t('mediation.systemIdentity');
export const getPrivateClarifyPrompt = (): string => i18n.t('mediation.privateClarify');
export const getSharedBridgePrompt = (): string => i18n.t('mediation.sharedBridge');
export const getDeescalateRewritePrompt = (): string => i18n.t('mediation.deescalateRewrite');
export const getEssenceExtractionPrompt = (): string => i18n.t('mediation.essenceExtraction');
export const getSafetyCheckPrompt = (): string => i18n.t('mediation.safetyCheck');
export const getSafetyResponse = (): string => i18n.t('mediation.safetyResponse');

// Legacy exports fuer Rueckwaertskompatibilitaet
export const SYSTEM_IDENTITY = i18n.t('mediation.systemIdentity');
export const PRIVATE_CLARIFY_PROMPT = i18n.t('mediation.privateClarify');
export const SHARED_BRIDGE_PROMPT = i18n.t('mediation.sharedBridge');
export const DEESCALATE_REWRITE_PROMPT = i18n.t('mediation.deescalateRewrite');
export const ESSENCE_EXTRACTION_PROMPT = i18n.t('mediation.essenceExtraction');
export const SAFETY_CHECK_PROMPT = i18n.t('mediation.safetyCheck');
export const SAFETY_RESPONSE = i18n.t('mediation.safetyResponse');
