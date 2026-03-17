# UNDERSTANDING - Three-Stage Rooms + GFK Essenzen

Stand: 2026-03-17

## Zielbild aus dem Prompt

Die Implementierung sollte vier Kernziele liefern:

- Drei-Stufen-Room-Architektur mit sofort nutzbarem Private Room fuer Person A.
- Strukturierte GFK-Essenzkarten mit spaltenbasierter Sichtbarkeit und bilingualer Darstellung.
- Refactoring der Edge Function `mediate` in modulare Bausteine.
- Legacy-Kompatibilitaet fuer alte `active`-Raeume und alte `essences`.

## Ist-Stand (was im Code vorhanden ist)

### 1) Drei-Stufen-Room-Architektur

- Neue Statuswerte sind im System enthalten: `private_phase`, `ready_phase`, `shared_active`.
- Statusautomat ist als Trigger/RPC-Kombination implementiert:
  - `join_room_by_code()` setzt `waiting -> private_phase`.
  - Readiness-Trigger setzt `private_phase -> ready_phase` (beide ready) und `ready_phase -> private_phase` (ein Teilnehmer zieht readiness zurueck).
  - `activate_shared_room()` setzt `ready_phase -> shared_active`.
- Pause/Resume ist vorhanden inklusive `status_before_pause`.
- `active` bleibt als Legacy-Status in Routing/ReadOnly kompatibel.

### 2) Gestaffelte Thread-Erstellung

- `private_a` wird direkt bei Raum-Erstellung angelegt.
- `private_b` wird erst beim Join angelegt.
- `shared` wird erst bei `shared_active` angelegt.
- Doppelte Erzeugung ist mit `ON CONFLICT DO NOTHING` abgesichert.

### 3) Prompt-Routing und Edge Function

- Routing wurde in `supabase/functions/mediate/routing.ts` zentralisiert.
- Routing basiert auf `room.status x scope` und blockiert ungueltige shared-Zugriffe mit `409`.
- `index.ts` ist orchestrierend, aber weiterhin groesser als das Zielbild "< 200 Zeilen".
- Zusaetzliche Actions sind integriert:
  - `bootstrap_private` (idempotente Erstbegruessung)
  - `generate_essence` (manuelle Essenzanforderung)

### 4) Produktfluss im Frontend

- Person A kann im privaten Raum bereits in `waiting` schreiben.
- Person B landet nach Join im eigenen privaten Thread.
- Readiness ist im Private Room integriert (`ReadinessCard`).
- Shared Room rendert mediatorisch (eigene User-Nachrichten + Mediator-Nachrichten), rohe Gegenseiten-Nachrichten sind ausgeblendet.
- Manuelle Essenzanforderung ist in Private und Shared Room als CTA verfuegbar.
- Timeline zeigt Legacy-Essenzen und GFK-Karten gemeinsam, inkl. manueller Phase.

### 5) GFK-Essenzkarten und Sichtbarkeit

- `essence_cards` + `essence_cards_view` existieren.
- `trigger_phase` unterstuetzt `after_private`, `after_shared`, `manual`.
- Sichtbarkeit ist spaltenbasiert umgesetzt (A sieht A-Spalten, B sieht B-Spalten).
- UI blendet leere Felder in Karten sinnvoll aus.

### 6) i18n

- Neue UI-Keys fuer manuelle Essenzanforderung sind in allen 6 Locales vorhanden.
- Timeline-Phasenlabels (`Private/Shared/Manual`) sind ebenfalls in allen 6 Locales vorhanden.
- Key-Paritaet zwischen `en` und den restlichen Locales ist aktuell gegeben.

## Wichtigste offene Luecken bis 10/10

### A) Architekturseitig

- Es fehlen formale SQL-Tests fuer den Statusautomaten und die Sichtbarkeitsmatrix.
- `mediate/index.ts` ist weiterhin relativ gross; weitere Entkopplung (z. B. context-builder/persistence) ist moeglich.

### B) Produktseitig

- Mediator-Readiness-Nudging ist noch primär UI-getrieben; das Prompting kann den Uebergang noch aktiver und validierender moderieren.
- Essenzqualitaet haengt stark vom Prompt-Tuning ab (Observation noch strikter faktenbasiert, Next Step noch konkreter).

### C) Engineering/DX

- Der Realtime-Pfad fuer `essence_cards` bleibt refetch-basiert (Insert auf Basistabelle, dann View-Refetch).
- Es fehlen explizite automatisierte Regressionstests fuer:
  - Readiness-Ruecknahme-Ablauf
  - Legacy `active` Raumverhalten
  - manuelle Essenzgenerierung End-to-End

## Konkrete 10/10-Delta-Liste

1. SQL/pgTAP-Tests fuer Status- und Sichtbarkeitsmatrix hinzufuegen.
2. `mediate/index.ts` weiter aufteilen (Routing/Context/Persistenz strikt trennen).
3. Prompt in `prompts/essence.ts` fuer nicht-generische Next Steps nachschaerfen.
4. Realtime fuer Essenzkarten eventbasierter machen (weniger Voll-Refetch).
5. E2E-Testfaelle fuer drei-stufigen Flow + manuelle Essenz + Legacy aktivieren.

## Relevante Dateien

- DB/Migrationen:
  - `supabase/migrations/20260317120000_three_stage_rooms.sql`
  - `supabase/migrations/20260317120001_essence_cards.sql`
  - `supabase/migrations/20260317120002_pause_resume_rooms.sql`
  - `supabase/migrations/20260317120003_readiness_room_touch.sql`
  - `supabase/migrations/20260317120004_greeting_and_cleanup.sql`
- Edge Function:
  - `supabase/functions/mediate/index.ts`
  - `supabase/functions/mediate/routing.ts`
  - `supabase/functions/mediate/prompts/private.ts`
  - `supabase/functions/mediate/essence-generator.ts`
- Frontend:
  - `src/screens/PrivateRoomScreen.tsx`
  - `src/screens/SharedRoomScreen.tsx`
  - `src/screens/EssenceTimelineScreen.tsx`
  - `src/hooks/useChatRoom.ts`
  - `src/components/ReadinessCard.tsx`
