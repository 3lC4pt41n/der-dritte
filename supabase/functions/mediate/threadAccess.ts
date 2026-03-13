export type RoomParticipantRole = 'participant_a' | 'participant_b';
export type ThreadScopeRecord = 'private_a' | 'private_b' | 'shared';
export type RequestedScope = 'private' | 'shared';

function expectedPrivateScope(role: RoomParticipantRole): ThreadScopeRecord {
  return role === 'participant_a' ? 'private_a' : 'private_b';
}

export function isThreadScopeCompatible(
  requestedScope: RequestedScope,
  threadScope: ThreadScopeRecord,
  participantRole: RoomParticipantRole,
): boolean {
  if (requestedScope === 'shared') {
    return threadScope === 'shared';
  }

  return threadScope === expectedPrivateScope(participantRole);
}
