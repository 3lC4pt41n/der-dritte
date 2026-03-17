# Beta-Readiness Audit Prompt – Der Dritte

> **Zweck:** Dieser Prompt wird in Codex oder Claude Cowork eingefügt.
> Er führt einen vollständigen Beta-Launch-Audit durch und liefert:
> eine Go/No-Go-Entscheidung, offene Blocker, und Bewertungen nach Kategorie.

---

## Der Prompt (ab hier kopieren)

```
Du bist ein erfahrener Mobile-App-Auditor und Release-Manager.
Deine Aufgabe: Führe einen vollständigen Beta-Readiness-Audit für die App
"Der Dritte" durch und liefere eine klare Go/No-Go-Empfehlung.

## Kontext zur App

"Der Dritte" ist eine React Native (Expo SDK 55) Mediation-App.
Zwei Menschen laden sich die App herunter, erstellen einen gemeinsamen "Room"
und bekommen einen KI-Mediator ("Der Dritte"), der ihnen hilft,
Konflikte respektvoll zu klären. Kein Therapeut, kein Richter — ein neutraler
digitaler Begleiter.

Tech-Stack:
- React Native / Expo SDK 55 / TypeScript
- Supabase (Auth, Postgres, Realtime, RLS, Edge Functions)
- LLM API (OpenAI-kompatibel) über Edge Function "mediate"
- RevenueCat für In-App-Purchases / Subscriptions
- i18n in 6 Sprachen (de, en, es, fr, it, ru)

Architektur-Highlights:
- Dependency-Injection-basierter sendMessageFlow (reine Funktion, testbar)
- Dual-Language Shared Room (jeder User sieht Mediator-Antwort in seiner Sprache)
- Essence-System (needs, summary, hot_topics, agreements, bridge, post_conflict_summary)
- Token-basierter Send-Flow mit Optimistic UI
- Safety-Flagging + lokalisierte Krisen-Hotlines in allen 6 Sprachen
- In-Memory Rate Limiting (20 req/min/user) auf der Edge Function
- Error Boundary mit i18n und Retry

## Deine Aufgabe

Analysiere das GESAMTE Repository systematisch und erstelle einen Audit-Report
mit folgender Struktur:

---

### TEIL 1: Bewertung nach Kategorie (je 1-10 Punkte)

Bewerte jede Kategorie mit einer Note von 1-10 und einer kurzen Begründung.
Nenne für jede Kategorie konkrete Dateinamen und Zeilennummern als Beleg.

#### Kategorie 1: Code-Qualität & Architektur
- TypeScript Strictness (kompiliert `tsc --noEmit` fehlerfrei?)
- Dead Code (verwaiste Hooks, unbenutzte Exports, auskommentierter Code)
- Separation of Concerns (UI / Business Logic / API Layer sauber getrennt?)
- Error Handling (try/catch, Error Boundaries, User-facing Fehlermeldungen)
- Naming Conventions und Code-Konsistenz

#### Kategorie 2: Sicherheit & Datenschutz
- Supabase RLS: Sind ALLE Tabellen mit Row-Level-Security geschützt?
  Prüfe jede Migration auf `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` und
  zugehörige Policies.
- Secrets Management: Sind API-Keys, Tokens, Credentials NUR in .env und
  NICHT im Code oder in Commits?
- Edge Function Hardening: CORS, Rate Limiting, Input Validation
- Safety System: Werden eskalierende/gefährdende Inhalte erkannt und
  mit Krisen-Ressourcen beantwortet?
- Auth Flow: Ist die Authentifizierung wasserdicht (Session-Handling,
  Token-Refresh, Logout)?

#### Kategorie 3: Test-Abdeckung
- Unit Tests: Welche kritischen Pfade sind getestet? Welche fehlen?
- E2E Tests: Gibt es Maestro-Flows? Welche User-Journeys decken sie ab?
- Edge Cases: Netzwerk-Fehler, leere States, Race Conditions
- Prüfe `tests/` Verzeichnis vollständig und `scripts/run-maestro.sh`

#### Kategorie 4: Funktionale Vollständigkeit (MVP)
Prüfe ob folgende Kernfunktionen implementiert UND funktional sind:
- [ ] Auth (Registrierung, Login, Logout, Passwort-Reset)
- [ ] Room erstellen und beitreten (via Code)
- [ ] Private Klärung (PRIVATE_CLARIFY Modus)
- [ ] Shared Bridge (SHARED_BRIDGE Modus)
- [ ] Deeskalation (DEESCALATE_REWRITE)
- [ ] Essence-System (alle Typen: needs, summary, hot_topics, agreements, bridge, post_conflict_summary)
- [ ] Token-/Credit-System (Purchase Flow über RevenueCat)
- [ ] Dual-Language Support im Shared Room
- [ ] Message Translation (fremde Nachrichten übersetzen)
- [ ] Paywall / Subscription
- [ ] i18n (alle 6 Sprachen, UI + Edge Function)
Für jede Funktion: Status (✅ implementiert / ⚠️ teilweise / ❌ fehlt) + Datei-Referenz.

#### Kategorie 5: UX & Onboarding
- Gibt es einen First-Use / Onboarding-Flow?
- Sind Fehlermeldungen User-freundlich und lokalisiert?
- Loading States, Empty States, Skeleton Screens?
- Navigation: Ist der Flow logisch und ohne Sackgassen?
- Accessibility Basics (testIDs für E2E, Screenreader-Labels)?

#### Kategorie 6: CI/CD & Deployment
- GitHub Actions: Welche Workflows existieren? Laufen sie zuverlässig?
- Supabase Deploy: Migrations + Edge Functions automatisiert?
- Gibt es ein Staging-Environment oder nur Production?
- Build Validation: Kompiliert die App für iOS/Android?
- Gibt es Smoke-Tests nach Deploy?

#### Kategorie 7: Monitoring & Observability
- Structured Logging (Edge Function, Client-Side)
- Error Tracking (Sentry, Crashlytics, o.ä.)
- Alerting bei Error-Rate-Spikes oder Safety-Flag-Häufung
- Analytics / Telemetrie (Nutzungsmetriken)
- Performance Monitoring (API-Latenz, LLM-Response-Zeiten)

#### Kategorie 8: Rechtliches & Compliance
- Datenschutzerklärung / Privacy Policy vorhanden?
- AGB / Terms of Service?
- Impressum (DACH-Pflicht)?
- App Store Guidelines Compliance (Apple + Google)?
- DSGVO: Datenverarbeitung dokumentiert? Lösch-Möglichkeit?
- KI-Transparenz: Ist dem User klar, dass ein LLM antwortet?

---

### TEIL 2: Beta-Blocker (Go/No-Go)

Erstelle eine Tabelle mit ALLEN Items die ein Beta-Launch blockieren:

| # | Blocker | Kategorie | Schwere (Critical/High/Medium) | Aufwand | Kann Codex/AI das lösen? |
|---|---------|-----------|-------------------------------|---------|--------------------------|
| 1 | ...     | ...       | ...                           | ...     | Ja/Nein/Teilweise        |

Unterscheide:
- **Critical** = Launch unmöglich ohne Fix (Sicherheitslücke, Crash, Datenverlust)
- **High** = Launch riskant, sollte vor Beta gefixt werden
- **Medium** = Akzeptabel für Beta, muss vor Public Launch gefixt werden

---

### TEIL 3: Pre-Beta Checkliste

Erstelle eine priorisierte Checkliste mit ALLEN Schritten die vor dem
Beta-Launch erledigt werden müssen. Gruppiere nach:

1. **Sofort (vor Beta-Start)** — nur echte Blocker
2. **Erste Beta-Woche** — wichtig aber nicht blockierend
3. **Vor Public Launch** — nice-to-have für Beta, Pflicht für GA

Format pro Item:
- [ ] Was genau zu tun ist
- Wer: Mensch / Codex / Claude / Supabase Dashboard
- Aufwand: Zeitschätzung
- Datei(en) die betroffen sind

---

### TEIL 4: Gesamtbewertung

Erstelle eine Zusammenfassungs-Tabelle:

| Kategorie                     | Note (1-10) | Status für Beta |
|-------------------------------|-------------|-----------------|
| Code-Qualität & Architektur   |             | ✅/⚠️/❌        |
| Sicherheit & Datenschutz      |             | ✅/⚠️/❌        |
| Test-Abdeckung                |             | ✅/⚠️/❌        |
| Funktionale Vollständigkeit   |             | ✅/⚠️/❌        |
| UX & Onboarding               |             | ✅/⚠️/❌        |
| CI/CD & Deployment            |             | ✅/⚠️/❌        |
| Monitoring & Observability    |             | ✅/⚠️/❌        |
| Rechtliches & Compliance      |             | ✅/⚠️/❌        |
| **GESAMT**                    |             |                 |

Dann:
- **GO / NO-GO Empfehlung** mit klarer Begründung
- **Risiko-Einschätzung** für Beta mit identifizierten Schwachstellen
- **Empfohlener Timeline** bis Beta-Launch (in Tagen)

---

## Wichtige Regeln für den Audit

1. Lies JEDE Datei im Repository. Überfliege nichts.
2. Prüfe JEDE SQL-Migration auf RLS-Policies.
3. Prüfe die Edge Function `supabase/functions/mediate/index.ts` Zeile für Zeile.
4. Sei ehrlich und kritisch — beschönige nichts.
5. Nenne IMMER Dateinamen + Zeilennummern als Beleg.
6. Wenn du etwas nicht prüfen kannst (z.B. Runtime-Verhalten), sag das explizit.
7. Der vorherige Audit (AUDIT-REPORT-v3.md) gab eine Gesamtnote von 9/10 —
   validiere oder korrigiere diese Einschätzung mit frischen Augen.
8. Beachte: Für Beta ist nicht alles perfekt nötig. Unterscheide klar zwischen
   "muss für Beta" und "muss für Production/GA".
```

---

## Nutzung

### In Codex (OpenAI)

1. Repository in Codex öffnen
2. Prompt oben einfügen
3. Codex wird das gesamte Repo durchgehen und den Audit-Report generieren

### In Claude Cowork

1. Ordner "der-dritte" auswählen
2. Prompt oben einfügen
3. Claude wird den Audit durchführen und als Markdown-Datei speichern

### Empfohlener Follow-up-Prompt

Nach dem Audit kannst du diesen Follow-up verwenden:

```
Basierend auf deinem Audit: Erstelle mir Codex-Tickets (je ein Prompt pro Ticket)
für alle Items die Codex/AI lösen kann. Sortiert nach Priorität.
Jedes Ticket soll enthalten: Datei(en), genaue Änderung, Akzeptanzkriterien.
```
