# Re-Audit: Three-Stage Rooms + GFK Essences

Datum: 2026-03-17  
Scope: Re-Audit der aktuellen Umsetzung gegen `PROMPT-three-stage-rooms-v3.md`, inklusive konkreter PR-Vorschlaege.

## Kurzfazit

Der Stand ist deutlich besser als im ersten Audit. Die Kernarchitektur steht jetzt: staged thread creation, `room_state_view`, Pause/Resume, GFK-Karten, Timeline, Legacy-Koexistenz und echte Feature-Commits.

Aktuelle Gesamteinschaetzung:

- Gesamt: ca. 7.0 / 10
- Architect: 7.7 / 10
- Product: 6.8 / 10
- Engineer: 6.3 / 10

Das Feature ist damit solide bis gut umgesetzt, aber noch nicht 10/10. Die groessten Restluecken liegen nicht mehr im groben DB-Design, sondern in der End-to-End-Integration: statusbasiertes Prompt-Routing, echte Realtime-Readiness, initiale Begruessungen, shared-room UX, i18n-Vollstaendigkeit und Dokumentation.

## Was ist schon gut umgesetzt

- Das Room-Statusmodell ist jetzt weitgehend robust, inkl. Readiness-Ruecknahme und Pause/Resume.
- Thread-Staging ist korrekt aufgeteilt: `private_a` bei Create, `private_b` bei Join, `shared` erst bei `shared_active`.
- `essence_cards` plus `essence_cards_view` bilden die Sichtbarkeitslogik fachlich gut ab.
- Legacy-Essenzen und GFK-Karten werden gemeinsam angezeigt und in der Timeline gemischt.
- Typen und ReadOnly-Logik sind sauber nachgezogen.
- GFK-Generierung ist asynchron und blockiert den Chat nicht.

## Offene Luecken Punkt fuer Punkt

### A1: Room-Status-Modell

Status: gut, fast fertig.

Staerken:

- `private_phase`, `ready_phase`, `shared_active` sind sauber ergänzt.
- Readiness-Ruecknahme von `ready_phase` nach `private_phase` ist vorhanden.
- Pause/Resume wurde nachgezogen, inklusive `status_before_pause`.

Offen:

- Es fehlen explizite SQL-Tests fuer die Statusuebergaenge.
- Es gibt keinen automatisierten Nachweis fuer den Fall: A ready -> B ready -> B unready -> A ready erneut.

Was fuer 10/10 fehlt:

- SQL-Testqueries oder pgTAP-Tests fuer alle Statuspfade.

Konkreter Fix:

- Migration oder Testdatei unter `supabase/tests/` anlegen mit:
  - Create room
  - Join room
  - Toggle readiness A/B
  - Assert `rooms.status`
  - Assert `status_before_pause`

### A2: Thread-Erstellung / gestaffeltes Timing

Status: fachlich gut, noch nicht ganz sauber aufgeraeumt.

Staerken:

- `private_a` wird bei Raumanlage erstellt.
- `private_b` wird im Join-RPC erzeugt.
- `shared` entsteht erst bei `shared_active`.

Offen:

- Der alte Trigger `on_room_activated` aus `001_initial_schema.sql` ist noch im Schema-Historienpfad vorhanden und wurde nicht explizit per Cleanup-Migration entfernt.

Was fuer 10/10 fehlt:

- Explizite Cleanup-Migration, die Altverhalten sichtbar ausraeumt.

Konkreter Fix:

- Neue Migration:
  - `DROP TRIGGER IF EXISTS on_room_activated ON public.rooms;`
  - optional `DROP FUNCTION IF EXISTS public.create_room_threads();`

### A3: Essenz-Schema + Sichtbarkeits-View

Status: stark umgesetzt.

Staerken:

- `essence_cards` hat die erwarteten Spalten.
- `is_person_a()` und `essence_cards_view` bilden die Sichtbarkeitsmatrix plausibel ab.
- Direkter Tabellenzugriff fuer Clients ist unterbunden; Lesen laeuft ueber die View.

Offen:

- Es fehlen konkrete Sichtbarkeits-Tests.
- Realtime fuer neue Karten ist technisch noch an die Basistabelle gekoppelt und erst danach view-basiert gelesen.

Was fuer 10/10 fehlt:

- Sichtbarkeits-Testmatrix fuer Participant A, Participant B und Fremdzugriff.
- Realtime-Surface, der nicht vom Base-Table-Insert-Event abhaengt.

Konkreter Fix:

- SQL-Testblock mit:
  - User A selects from `essence_cards_view`
  - User B selects from `essence_cards_view`
  - non-participant gets 0 rows
- Alternativ `room_events` oder `rooms.updated_at` als Refetch-Trigger statt `essence_cards`-Subscription.

### A4: Edge Function Modularisierung

Status: gut, aber nicht fertig poliert.

Staerken:

- Prompt-Dateien, Middleware und GFK-Generator sind modularisiert.
- Das Refactoring ist jetzt in echten Feature-Commits sichtbar.

Offen:

- `supabase/functions/mediate/index.ts` ist immer noch relativ gross und uebernimmt zu viele Orchestrierungsaufgaben.

Was fuer 10/10 fehlt:

- `index.ts` als duenne Routing-/Composition-Schicht.

Konkreter Fix:

- Zusaetzliche Module einfuehren:
  - `context-builder.ts`
  - `message-persistence.ts`
  - `stage-routing.ts`

### A5: Legacy-Kompatibilitaet

Status: gut.

Staerken:

- `active` bleibt erhalten.
- Legacy-Essenzen und GFK-Karten werden zusammen dargestellt.
- Die Timeline mischt beide Systeme chronologisch.

Offen:

- Altpfade sind noch nicht voll dokumentiert.
- Der Alt-Trigger ist noch nicht bereinigt.

Was fuer 10/10 fehlt:

- Dokumentierte Legacy-Regeln in `HANDOFF.md`.
- Cleanup-Migration fuer Alt-Trigger.

### A6: Realtime-Subscriptions

Status: brauchbar, aber nicht vollstaendig.

Staerken:

- `rooms`-Statusupdates werden live nachgeladen.
- Legacy- und GFK-Essenzen haben Realtime-Hooks.

Offen:

- Reine Readiness-Aenderungen sind nicht garantiert live sichtbar, wenn sich `rooms.status` nicht mitaendert.
- GFK-Realtime subscribed auf `essence_cards` und refetched dann via View.

Was fuer 10/10 fehlt:

- Ein stabiler Event-Surface fuer Readiness und GFK-Updates.

Konkreter Fix:

- In `set_ready_for_shared_room()` nach dem Update `rooms.updated_at = now()` setzen.
- Optional `room_events`-Tabelle einfuehren.

### P1: Sofortiger privater Raum fuer Person A

Status: verbessert, aber noch nicht fertig.

Staerken:

- A kann direkt in den privaten Thread navigieren.
- Der private Raum ist nicht mehr im `waiting` read-only.

Offen:

- Es gibt noch keinen initialen Mediator-Gruß.
- Der Flow fuehlt sich noch nicht komplett "sofort und gefuehrt" an.

Was fuer 10/10 fehlt:

- Seeded intro message direkt beim ersten Oeffnen.

Konkreter Fix:

- Neue bootstrap action, die beim ersten Oeffnen des Threads eine Mediator-Message schreibt.

### P2: Join-Flow Person B

Status: solide.

Staerken:

- B landet jetzt im eigenen privaten Raum statt in der Overview.

Offen:

- Keine eigenstaendige Begruessung fuer B.
- Keine sichtbare Benachrichtigung an A, dass B eingetreten ist.

Was fuer 10/10 fehlt:

- B-spezifischer intro prompt.
- Join event fuer A, idealerweise als RoomOverview- oder private-room-Hinweis.

Konkreter Fix:

- `bootstrap_private` fuer `participant_b`.
- Optional Event-Banner: "Die andere Person ist jetzt da."

### P3: Bereitschafts-Signalisierung

Status: funktional, aber nicht produktreif.

Staerken:

- Readiness-Button ist da.
- Ruecknahme ist da.
- Shared-Room-Aktivierung ist an `ready_phase` gekoppelt.

Offen:

- Readiness lebt nur in der Overview.
- Der Mediator schlaegt den Uebergang nicht aktiv vor.
- Live-Status gegenueber der anderen Person ist noch nicht robust.

Was fuer 10/10 fehlt:

- Readiness in den privaten Chat.
- Proaktive readiness-fokussierte Prompting-Phase.
- Sichere Live-Aktualisierung.

Konkreter Fix:

- `ReadinessCard` auch in `PrivateRoomScreen`.
- Private Prompt fuer `private_phase/ready_phase` anpassen: Essenz validieren, readiness behutsam anbahnen.

### P4: GFK-Essenzkarten inhaltlich

Status: gut.

Staerken:

- Die 5 Ebenen sind strukturell vorhanden.
- Leere Felder werden im UI sinnvoll ausgeblendet.

Offen:

- Prompting koennte Beobachtung und naechsten Schritt noch strikter fuehren.

Was fuer 10/10 fehlt:

- Weniger generische, staerker konkrete Outputs.

Konkreter Fix:

- Prompt in `prompts/essence.ts` schaerfen:
  - Observation muss faktenbasiert und wertfrei sein
  - next step maximal 1 kleiner Schritt
  - keine abstrakten Formulierungen wie "mehr reden"

### P5: Timing und Generierung der GFK-Essenzen

Status: gut, aber nicht vollstaendig.

Staerken:

- Automatische Generierung nach privat/shared ist vorhanden.

Offen:

- `manual` trigger phase ist typisiert, aber als Feature nicht ausgebaut.

Was fuer 10/10 fehlt:

- UI-Trigger "Soll ich zusammenfassen?"

Konkreter Fix:

- CTA im Private und Shared Room einfuehren.
- Backend so erweitern, dass `trigger_phase = 'manual'` persistiert wird.

### P6: Essenz-Timeline / Beziehungslandkarte

Status: jetzt brauchbar.

Staerken:

- Eigener Timeline-Screen existiert.
- Legacy und GFK werden gemeinsam sortiert.

Offen:

- Kein Themen-/Titel-Header pro Karte.
- Kein sauberer UI-Fehlerzustand bei Ladeproblemen.

Was fuer 10/10 fehlt:

- Bessere Kartenkontextualisierung.

Konkreter Fix:

- Header je Karte:
  - `Private`
  - `Shared`
  - `Manual`
- Optional kurzer Observation-Excerpt als Titel.

### P7: Bilinguale Mediation

Status: technisch okay, produkthaft noch nicht stark genug.

Staerken:

- `target_user_id`-Architektur bleibt nutzbar.
- Shared Room kann gezielte Mediator-Nachrichten liefern.

Offen:

- Der Shared Room zeigt weiterhin rohe User-Messages der Gegenseite plus Uebersetzung.

Was fuer 10/10 fehlt:

- Shared Room als mediatorisch gefilterter Raum, nicht als halb-direkter Chat.

Konkreter Fix:

- In `SharedRoomScreen` nur anzeigen:
  - eigene user messages
  - mediator messages
- Fremde rohe user messages nicht rendern.

### P8: Edge Cases / Produkt

Status: okay.

Staerken:

- Solo-Use-Case bleibt brauchbar.
- Safety ist weiter aktiv.

Offen:

- Ohne bootstrap intro und ohne gute readiness-realtime fuehlt sich asynchrone Nutzung noch rau an.

Was fuer 10/10 fehlt:

- Gefuehrter Einstieg und bessere Statuskommunikation.

### E1: TypeScript-Typen

Status: sehr gut.

Staerken:

- `RoomStatus`, `RoomParticipant`, `EssenceCard`, `RoomState` sind sauber ergaenzt.

Offen:

- Kein grosser offener Typenblocker.

### E2: ReadOnly-Logik

Status: sehr gut.

Staerken:

- Private rooms sind in `waiting` beschreibbar.
- Shared room bleibt bis `shared_active` oder `active` gesperrt.

Offen:

- Kein grosser offener Blocker.

### E3: Error-Handling

Status: mittel.

Staerken:

- GFK-Ladefehler im Overview sind sichtbar.
- Backendfehler bei GFK landen in Sentry.

Offen:

- Background-GFK-Fehler sind fuer Nutzer weiter weitgehend unsichtbar.
- Timeline loggt Fehler nur in die Konsole.

Was fuer 10/10 fehlt:

- Einheitliche Fehlerflaechen im UI.

Konkreter Fix:

- `EssenceTimelineScreen` um `error` state erweitern.
- Optional Retry-CTA fuer manuelle GFK-Generierung.

### E4: Prompt-Routing-Logik

Status: klare Hauptluecke.

Staerken:

- Middleware validiert Status gegen Scope.

Offen:

- Die eigentliche Mode-Wahl ignoriert `roomStatus`.

Was fuer 10/10 fehlt:

- Eine echte Routing-Matrix.

Konkreter Fix:

- Neue Datei `stage-routing.ts`
- explizite Auswahl von `PRIVATE_INTAKE`, `PRIVATE_PREPARE_SHARED`, `SHARED_BRIDGE`, `DEESCALATE_REWRITE`

### E5: Migrationen

Status: gut.

Staerken:

- Die groben Deploy-Risiken aus dem ersten Audit sind adressiert.
- Migrationen sind klarer getrennt.

Offen:

- Cleanup-Migration fuer Alttrigger fehlt noch.
- Verifikationsqueries fehlen.

### E6: i18n

Status: mittel.

Staerken:

- Die meisten neuen Strings sind vorhanden.

Offen:

- `roomOverview.viewAllEssences` fehlt in mehreren Locales.
- Einige neue Strings sind sprachlich noch roh.

Was fuer 10/10 fehlt:

- Vollstaendige Key-Paritaet in allen 6 Sprachen.

Konkreter Fix:

- Fehlende Keys in `de`, `es`, `fr`, `ru` nachziehen.
- Readiness- und Banner-Texte redaktionell glätten.

### E7: Performance & Realtime

Status: okay.

Staerken:

- Kein massiver Realtime-Overload sichtbar.
- GFK-Generierung ist nicht blocking.

Offen:

- Realtime bleibt refetch-lastig.
- GFK-Realtime haengt am Base-Table-Insert.

Was fuer 10/10 fehlt:

- Schmalere Event-Surfaces und weniger Voll-Refetch.

### E8: HANDOFF / Dokumentation

Status: unzureichend.

Staerken:

- Keine. Die Dateien sind aktuell nur Placeholder.

Offen:

- `HANDOFF.md`
- `UNDERSTANDING.md`

Was fuer 10/10 fehlt:

- Dokumentation des Statusautomaten, der Prompt-Routing-Matrix, der Sichtbarkeitsmatrix und des Legacy-Verhaltens.

## Priorisierte PR-Slices

### PR 1: Statusbasiertes Prompt-Routing fertigziehen

Ziel:

- Die Drei-Stufen-Architektur muss auch im Mediator-Verhalten wirklich existieren.

Betroffene Dateien:

- `supabase/functions/mediate/index.ts`
- `supabase/functions/mediate/prompts/private.ts`
- neu: `supabase/functions/mediate/routing.ts`

Umsetzung:

- `mode` nicht mehr nur aus `scope` ableiten.
- Routing-Matrix einfuehren:
  - `waiting + private -> PRIVATE_INTAKE`
  - `private_phase + private -> PRIVATE_PREPARE_SHARED`
  - `ready_phase + private -> PRIVATE_PREPARE_SHARED`
  - `shared_active + shared -> SHARED_BRIDGE`
  - `active + shared -> SHARED_BRIDGE`
  - `shared + anything else -> 409`
- `private.ts` splitten in:
  - `buildPrivateIntakePrompt()`
  - `buildPrivatePrepareSharedPrompt()`

Acceptance Criteria:

- Antworten in `waiting` klingen anders als in `private_phase`.
- Shared Room bleibt serverseitig blockiert, wenn `room.status` noch nicht passt.

Hebt:

- `E4`
- `P3`
- `P1`

### PR 2: Readiness-Realtime wirklich live machen

Ziel:

- Wenn A oder B readiness toggelt, muss die Gegenseite das sofort sehen.

Betroffene Dateien:

- `supabase/migrations/20260317120000_three_stage_rooms.sql`
- `src/screens/RoomOverviewScreen.tsx`

Umsetzung:

- In `set_ready_for_shared_room()` nach dem readiness update:

```sql
UPDATE rooms
SET updated_at = now()
WHERE id = p_room_id;
```

- Bestehenden `rooms`-Realtime-Kanal weiterverwenden.

Acceptance Criteria:

- A setzt readiness -> B sieht es ohne Screen-Wechsel.
- A nimmt readiness zurueck -> B sieht es ebenfalls live.

Hebt:

- `A6`
- `P3`
- `E7`

### PR 3: Bootstrap-Greetings fuer private Raeume

Ziel:

- Der private Raum darf sich nicht leer anfuehlen.

Betroffene Dateien:

- `src/screens/RoomSetupScreen.tsx`
- `src/screens/JoinRoomScreen.tsx`
- `src/screens/PrivateRoomScreen.tsx`
- `supabase/functions/mediate/index.ts`

Umsetzung:

- Beim ersten Oeffnen eines privaten Threads pruefen:
  - gibt es schon eine Mediator-Nachricht?
- Wenn nein:
  - A bekommt ein Intake-Intro
  - B bekommt ein Join-Intro
- Serverseitig idempotent erzeugen.

Acceptance Criteria:

- A sieht sofort eine erste Mediator-Nachricht.
- B bekommt nach Join eine andere Begruessung.
- Keine Duplikate bei Reopen.

Hebt:

- `P1`
- `P2`
- `P8`

### PR 4: Readiness in den Private Room integrieren

Ziel:

- Readiness gehoert in den privaten Gespraechskontext.

Betroffene Dateien:

- `src/screens/PrivateRoomScreen.tsx`
- `src/components/ReadinessCard.tsx`
- `src/lib/db/rooms.ts`

Umsetzung:

- `ReadinessCard` zusaetzlich im `PrivateRoomScreen` rendern.
- `roomState` dort mitladen.
- Sichtbar in `private_phase` und `ready_phase`.

Acceptance Criteria:

- Nutzer kann readiness im privaten Chat setzen.
- Private Room zeigt Partner-/Bereitstatus ohne Umweg ueber Overview.

Hebt:

- `P3`
- `P8`

### PR 5: Shared Room mediatorisch statt roh rendern

Ziel:

- Im Shared Room sollte die Gegenseite nicht ungefiltert sichtbar sein.

Betroffene Dateien:

- `src/screens/SharedRoomScreen.tsx`
- `src/hooks/useChatRoom.ts`

Umsetzung:

- Rendering-Regel aendern:
  - eigene User-Nachrichten sichtbar
  - Mediator-Nachrichten sichtbar
  - rohe User-Nachrichten der Gegenseite nicht rendern
- `target_user_id`-Nachrichten bevorzugen.

Acceptance Criteria:

- A sieht im bilingualen Shared Room nicht mehr die rohe Originalnachricht von B.
- Monolinguale Raeume brechen nicht.

Hebt:

- `P7`
- `P4`
- `P8`

### PR 6: Manual GFK Summary + Timeline-Finish

Ziel:

- GFK darf nicht nur fire-and-forget im Hintergrund passieren.

Betroffene Dateien:

- `src/screens/PrivateRoomScreen.tsx`
- `src/screens/SharedRoomScreen.tsx`
- `src/screens/EssenceTimelineScreen.tsx`
- `supabase/functions/mediate/essence-generator.ts`

Umsetzung:

- CTA einfuehren:
  - "Soll ich zusammenfassen?"
- `trigger_phase = 'manual'` wirklich ausloesen und speichern.
- Timeline um echten Fehlerzustand erweitern.

Acceptance Criteria:

- Manuelle GFK-Karte kann aus UI ausgelöst werden.
- Timeline zeigt auto und manual gemeinsam.

Hebt:

- `P5`
- `P6`
- `E3`

### PR 7: i18n, Doku, Cleanup

Ziel:

- Release-Polish.

Betroffene Dateien:

- `src/i18n/locales/*.json`
- `HANDOFF.md`
- `UNDERSTANDING.md`
- neue Cleanup-Migration

Umsetzung:

- Fehlende Locale-Keys ergänzen, insbesondere `roomOverview.viewAllEssences`.
- Readiness- und Banner-Texte sprachlich glätten.
- `HANDOFF.md` schreiben:
  - Statusautomat
  - Prompt-Routing-Matrix
  - Sichtbarkeitsmatrix
  - Legacy-Verhalten
- `UNDERSTANDING.md` schreiben:
  - Was wurde umgesetzt
  - Was ist noch offen
- Cleanup-Migration fuer Alt-Trigger.

Acceptance Criteria:

- Keine fehlenden Keys in den 6 Locales.
- `HANDOFF.md` und `UNDERSTANDING.md` sind nicht mehr Placeholder.
- Alt-Trigger ist entfernt.

Hebt:

- `E6`
- `E8`
- `A2`

## Empfohlene Reihenfolge

1. PR 1: Prompt-Routing
2. PR 2: Readiness-Realtime
3. PR 3: Bootstrap-Greetings
4. PR 4: Readiness im Private Room
5. PR 5: Mediatorischer Shared Room
6. PR 6: Manual GFK + Timeline
7. PR 7: i18n + Doku + Cleanup

## Wenn nur 3 PRs realistisch sind

Dann diese drei:

1. Prompt-Routing
2. Readiness-Realtime plus Private-Room-Readiness
3. Bootstrap-Greetings plus Shared-Room-Rendering

## Empfehlung

Der Stand ist nicht mehr grundsaetzlich kaputt. Die Architektur ist jetzt tragfaehig. Fuer ein finales 10/10-Release muessen aber vor allem die letzten Integrations- und Produktluecken geschlossen werden:

- statusbewusste Mediationslogik
- robuste Live-Readiness
- gefuehrter Einstieg in beide privaten Raeume
- shared room ohne rohe Gegenpartei-Nachrichten
- vollstaendige i18n
- echte technische Dokumentation
