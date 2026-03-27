export function normalizeInviteCode(inviteCode: string): string {
  return inviteCode
    .trim()
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
}

export function formatInviteCodeForDisplay(inviteCode: string): string {
  return normalizeInviteCode(inviteCode).toUpperCase();
}
