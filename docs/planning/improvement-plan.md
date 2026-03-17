# Nachbesserungsplan: Der Dritte – von 7.5 auf 10/10

Erstellt: 2026-03-17
Basis: Codex-Abgabe P3/PR6 + Review gegen Re-Audit + Pitch Deck Vision

## Kontext

Die Codex-Abgabe hebt den Stand von 7.0 auf ca. 7.5–8.0. Die Architektur ist jetzt
tragfaehig: Drei-Stufen-Statusmodell, gestaffelte Threads, GFK-Essenzen, Routing-Matrix,
bilingualer Shared Room. Was fehlt, ist ueberwiegend Produkt-Feinschliff, Prompt-Qualitaet
und Engineering-Hygiene — nicht mehr Grundlagenarbeit.

---

## Phase 1: Prompt-Qualitaet (Impact: hoch, Aufwand: mittel)

### 1.1 INTAKE vs. PREPARE_SHARED spuerbar unterscheiden

Problem: Beide Phasen klingen im Mediator-Output zu aehnlich. Der Pitch verspricht
"Klarheit vor Kommunikation" (privat) und "Verstehen vor Reaktion" (shared).

Massnahmen:

- `buildPrivateIntakePrompt`: Ton bewusst langsamer, mehr Raum-gebend. Keine
  Ich-Satz-Vorschlaege in den ersten 3 Nachrichten. Erst zuhoren, dann spiegeln.
- `buildPrivatePrepareSharedPrompt`: Aktiv zusammenfassen, GFK-Essenz verdichten.
  Explizit den Uebergang anbieten: "Ich habe das Gefuehl, du hast jetzt Klarheit.
  Moechtest du den gemeinsamen Raum oeffnen?"
- Testbar machen: 5 Beispielkonversationen pro Phase, Blindvergleich der Outputs.

Dateien: `supabase/functions/mediate/prompts/private.ts`

### 1.2 GFK-Essenz-Prompts schaerfen

Problem: Beobachtungen sind manchmal zu abstrakt, naechste Schritte zu generisch
("mehr miteinander reden").

Massnahmen:

- Observation MUSS ein konkretes, beobachtbares Verhalten benennen (kein Interpretieren).
- Next Step MUSS genau eine kleine, sofort umsetzbare Handlung sein.
- Negative Examples im Prompt ergaenzen: "NICHT: 'Ihr solltet mehr reden.' SONDERN:
  'Beim naechsten Streitpunkt erst 10 Sekunden schweigen, dann mit Ich beginnen.'"

Dateien: `supabase/functions/mediate/essence-generator.ts` (Prompt-Block ab Zeile ~430)

### 1.3 Bootstrap-Greetings redaktionell polieren

Problem: Die Begruessungen sind funktional, aber nicht warm genug fuer den Pitch-Ton
("neutral, wohlwollend, nicht wertend").

Massnahmen:

- Deutsche Texte von Hand ueberarbeiten (kein Codex/LLM).
- Russische Texte sind aktuell Transliteration — echtes Kyrillisch verwenden.
- Franzoesische Texte: Apostrophe ergaenzen (je t'ecoute statt je t ecoute).

Dateien: `supabase/functions/mediate/prompts/private.ts` (buildPrivateBootstrapGreeting)

---

## Phase 2: UX-Feinschliff (Impact: hoch, Aufwand: mittel)

### 2.1 Shared Room: Paraphrase visuell kennzeichnen

Problem: Im Shared Room sieht der Nutzer Mediator-Nachrichten, kann aber nicht
unterscheiden ob der Mediator direkt zu ihm spricht oder die Essenz der Gegenseite
wiedergibt. Das Pitch Deck sagt: "Er bringt die Essenz ein — ohne woertlich zu zitieren."

Massnahmen:

- Mediator-Nachrichten mit `target_user_id` + Metadata-Flag `is_paraphrase: true`
  erhalten ein kleines Label: "Die andere Seite meint..." / "The other person means..."
- Styling: leicht anderer Hintergrund oder ein subtiler Indikator-Strich links.

Dateien: `src/screens/SharedRoomScreen.tsx`, `supabase/functions/mediate/index.ts`

### 2.2 Readiness: Mediator-gefuehrter Uebergang

Problem: Der Readiness-Button existiert, aber der Mediator leitet den Uebergang nicht
aktiv ein. Der Pitch sagt: "Der Dritte spiegelt, klaert und hilft formulieren."

Massnahmen:

- Nach ~5 sinnvollen Nachrichten im Private Room: Mediator fragt proaktiv ob die
  Person bereit ist ("Ich habe das Gefuehl, du hast jetzt eine klare Vorstellung.
  Soll ich schauen ob die andere Person auch bereit ist?").
- Dies wird ueber eine Heuristik im Prompt gesteuert (Message-Count + Sentiment),
  nicht ueber harte Regeln.

Dateien: `supabase/functions/mediate/prompts/private.ts`, evtl. `index.ts`

### 2.3 i18n redaktionell glaetten

Problem: Alle 248 Keys sind vorhanden (Key-Paritaet 6/6), aber manche Texte wirken
maschinell uebersetzt. Bei einer App deren Kernwert "Sprache" ist, faellt das auf.

Massnahmen:

- Readiness-Texte, Banner-Texte und Mediator-Greetings in allen 6 Sprachen von
  Muttersprachlern reviewen lassen (oder zumindest manuell polieren).
- Russisch: Transliteration durch echtes Kyrillisch ersetzen (Bootstrap-Greetings).

Dateien: `src/i18n/locales/*.json`, `prompts/private.ts`

---

## Phase 3: index.ts aufbrechen (Impact: mittel, Aufwand: mittel)

### 3.1 Routing + Context + Persistence extrahieren

Problem: `index.ts` ist ~620 Zeilen. Der Audit fordert explizit das Splitting in
`context-builder.ts`, `message-persistence.ts`, `stage-routing.ts`. Die `routing.ts`
existiert bereits, wird aber noch nicht voll genutzt.

Massnahmen:

- `context-builder.ts`: Essenz-Kontext-Zusammenbau (aktuell Zeilen ~300–380 in index.ts)
- `message-persistence.ts`: Message Insert/Update Logik (aktuell Zeilen ~400–450)
- `stage-routing.ts` -> bestehende `routing.ts` erweitern um Prompt-Selektion
- `index.ts` wird zur duennen Orchestrierungsschicht (<200 Zeilen)

Dateien: `supabase/functions/mediate/index.ts` -> Split in 3 neue Module

---

## Phase 4: Automatisierte Tests (Impact: mittel, Aufwand: hoch)

### 4.1 pgTAP fuer Statusautomaten

Problem: Null automatisierte DB-Tests. Die SQL-Validierungsqueries sind ein guter
manueller Ausgangspunkt, aber nicht CI-faehig.

Massnahmen:

- `supabase/tests/rooms_status_test.sql` als pgTAP-Testsuite
- Tests fuer: A ready -> B ready -> activate, readiness retraction, pause/resume
- In CI einbinden (braucht lokale Supabase-Instanz oder Test-DB)

### 4.2 E2E-Tests fuer den Drei-Stufen-Flow

Problem: Kein E2E-Test deckt den vollen Flow ab: Create -> Private A -> Join B ->
Private B -> Ready A -> Ready B -> Shared -> Essence.

Massnahmen:

- Detox oder Maestro E2E-Test fuer den Kern-Happy-Path
- Mindestens ein Smoke-Test der den gesamten Lifecycle durchlaeuft

### 4.3 Prompt-Regression-Tests

Problem: Prompt-Aenderungen koennen unbemerkt die Mediator-Qualitaet verschlechtern.

Massnahmen:

- 10 "Golden Conversations" als Testfixtures
- Bewertung nach: Ton (neutral/wohlwollend), Laenge (<150 Woerter), keine Diagnosen,
  keine Schuldzuweisungen
- Kann als manueller Checkpoint oder als LLM-as-Judge laufen

---

## Phase 5: Infrastruktur-Polish (Impact: niedrig, Aufwand: niedrig)

### 5.1 Realtime Event-Surface optimieren

Problem: GFK-Realtime subscribed auf die Base-Table und refetched dann via View.
Funktioniert, ist aber nicht elegant.

Massnahmen:

- `rooms.updated_at` als einziger Event-Trigger (bereits teilweise umgesetzt)
- Optional: `room_events`-Tabelle fuer granulare Events

### 5.2 CI komplett gruen halten

Problem: Pre-existierende TS-Fehler in send-auth-email blockierten CI. Jetzt gefixt,
aber fragil.

Massnahmen:

- Alle Edge Functions muessen `deno check` bestehen
- Pre-commit Hook der `npm run test:edge` ausfuehrt

---

## Empfohlene Reihenfolge

| Prio | Phase                              | Geschaetzter Aufwand | Hebt Score um |
| ---- | ---------------------------------- | -------------------- | ------------- |
| 1    | 1.1 + 1.3: Prompt-Ton schaerfen    | 2-3h                 | +0.5          |
| 2    | 2.1 + 2.2: Shared Room UX          | 3-4h                 | +0.5          |
| 3    | 2.3 + 1.2: i18n + Essenz-Qualitaet | 2-3h                 | +0.3          |
| 4    | 3.1: index.ts splitten             | 2-3h                 | +0.2          |
| 5    | 4.1: pgTAP-Tests                   | 3-4h                 | +0.3          |
| 6    | 4.2 + 4.3: E2E + Prompt-Tests      | 4-6h                 | +0.2          |

Gesamt: ~16-23h fuer das volle Delta von 7.5 auf 10/10.

Wenn nur 8h realistisch sind: Phase 1 + Phase 2 bringen den groessten Sprung
(von ~7.5 auf ~8.8). Der Rest ist Engineering-Hygiene und kann iterativ folgen.

---

## Zusammenfassung

Die Codex-Abgabe hat die Architektur richtig aufgesetzt. Was jetzt fehlt ist nicht
Struktur, sondern Seele: Der Mediator muss sich anfuehlen wie der "gemeinsame digitale
Freund" aus dem Pitch — warm, behutsam, spuerbar anders je nach Phase. Das ist
Prompt-Arbeit und UX-Design, kein Backend-Engineering. Die technische Schuld
(index.ts-Groesse, fehlende Tests) ist real, aber nicht release-blockierend.
