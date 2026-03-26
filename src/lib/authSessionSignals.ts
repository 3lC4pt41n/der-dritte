let intentionalLogoutRequested = false;

export function markIntentionalLogout(): void {
  intentionalLogoutRequested = true;
}

export function consumeIntentionalLogout(): boolean {
  const wasRequested = intentionalLogoutRequested;
  intentionalLogoutRequested = false;
  return wasRequested;
}

export function clearIntentionalLogout(): void {
  intentionalLogoutRequested = false;
}
