import type { RelationshipType, TransitionMode, IntensityLevel } from './types.ts';

export interface RelationshipPreset {
  minPrivateMessages: number;
  deepProcessHoldThreshold: number;
  intensityModifier: number;
  referralThreshold: 'high' | 'critical';
  privateWordLimit: number;
  allowedSharedModes: Array<Extract<TransitionMode, 'LIVE_SHARED' | 'ASYNC_SHARED'>>;
}

export const RELATIONSHIP_PRESETS: Record<RelationshipType, RelationshipPreset> = {
  cofounder: {
    minPrivateMessages: 4,
    deepProcessHoldThreshold: 5,
    intensityModifier: 1.0,
    referralThreshold: 'high',
    privateWordLimit: 130,
    allowedSharedModes: ['LIVE_SHARED', 'ASYNC_SHARED'],
  },
  work: {
    minPrivateMessages: 3,
    deepProcessHoldThreshold: 4,
    intensityModifier: 0.8,
    referralThreshold: 'critical',
    privateWordLimit: 100,
    allowedSharedModes: ['LIVE_SHARED', 'ASYNC_SHARED'],
  },
  friends: {
    minPrivateMessages: 4,
    deepProcessHoldThreshold: 5,
    intensityModifier: 1.0,
    referralThreshold: 'critical',
    privateWordLimit: 120,
    allowedSharedModes: ['LIVE_SHARED', 'ASYNC_SHARED'],
  },
  partner: {
    minPrivateMessages: 5,
    deepProcessHoldThreshold: 6,
    intensityModifier: 1.2,
    referralThreshold: 'high',
    privateWordLimit: 140,
    allowedSharedModes: ['ASYNC_SHARED'],
  },
  family: {
    minPrivateMessages: 5,
    deepProcessHoldThreshold: 6,
    intensityModifier: 1.1,
    referralThreshold: 'high',
    privateWordLimit: 130,
    allowedSharedModes: ['LIVE_SHARED', 'ASYNC_SHARED'],
  },
};

export const INTENSITY_LEVEL_ORDER: Record<IntensityLevel, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};
