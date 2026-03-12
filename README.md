# Der Dritte

**Ein gemeinsamer digitaler Freund zur Verständigung zwischen Menschen.**

Kein Therapeut. Kein Ratgeber. Kein Richter.
Sondern ein neutraler, ruhiger Dritter, der hilft, Gedanken zu sortieren,
Sprache zu entschärfen und Verständigung möglich zu machen.

---

## Architektur

```
React Native (Expo SDK 55)
     |
     +-- Supabase (Auth, Postgres, Realtime, RLS, Edge Functions)
     |
     +-- LLM API (OpenAI / kompatibel)
     |
     +-- Mediation Edge Function (Prompts, Guardrails, Essenz-Extraktion)
     |
     +-- i18n (i18next – 6 Sprachen: DE, EN, IT, FR, RU, ES)
```

## Projektstruktur

```
der-dritte/
├── App.tsx                          # Einstiegspunkt (Sprach-Check + Auth)
├── app.json                         # Expo-Konfiguration
├── package.json
├── tsconfig.json
├── .env.example                     # Umgebungsvariablen-Vorlage
│
├── .github/
│   └── workflows/
│       └── supabase-deploy.yml      # CI/CD: Migrations + Edge Functions
│
├── supabase/
│   ├── config.toml                  # Supabase CLI Konfiguration
│   ├── migrations/
│   │   ├── 001_initial_schema.sql   # Komplettes DB-Schema mit RLS
│   │   └── 005_post_conflict_summary_essence.sql # Neue Essence-Art fuer Deeskalations-Summaries
│   └── functions/
│       └── mediate/
│           └── index.ts             # Edge Function: Mediation-API (Deno)
│
└── src/
    ├── types/index.ts               # Alle TypeScript-Typen
    │
    ├── i18n/
    │   ├── index.ts                 # i18next Konfiguration + Helpers
    │   └── locales/
    │       ├── de.json              # Deutsch (Referenz)
    │       ├── en.json              # English
    │       ├── it.json              # Italiano
    │       ├── fr.json              # Français
    │       ├── ru.json              # Русский
    │       └── es.json              # Español
    │
    ├── lib/
    │   ├── supabase.ts              # Supabase Client
    │   ├── db/
    │   │   ├── rooms.ts             # Raum-Queries
    │   │   ├── messages.ts          # Nachrichten-Queries + Realtime
    │   │   └── essences.ts          # Essenz-Queries + Realtime
    │
    ├── screens/
    │   ├── LanguagePickerScreen.tsx  # Sprachauswahl (erster Start)
    │   ├── AuthScreen.tsx           # Login / Signup
    │   ├── HomeScreen.tsx           # Raumliste
    │   ├── RoomSetupScreen.tsx      # Raum erstellen
    │   ├── JoinRoomScreen.tsx       # Raum beitreten
    │   ├── RoomOverviewScreen.tsx   # Raum-Übersicht
    │   ├── PrivateRoomScreen.tsx    # Privater Chat mit Der Dritte
    │   └── SharedRoomScreen.tsx     # Gemeinsamer moderierter Raum
    │
    ├── components/
    │   ├── MessageBubble.tsx        # Chat-Nachrichtendarstellung
    │   ├── EssenceCard.tsx          # Essenz-Anzeige
    │   ├── SafetyBanner.tsx         # Sicherheitshinweis (lokalisierte Hotlines)
    │   └── ScreenErrorBoundary.tsx  # UI-Fallback bei Render-Fehlern
    │
    ├── hooks/
    │   ├── useChatRoom.ts           # Zentraler Chat-Hook (Realtime, Send-Flow, Safety)
    │   └── usePurchases.ts          # RevenueCat + Tokenstatus
    │
    └── navigation/
        └── AppNavigator.tsx         # Stack Navigation + Auth Guard
```

## Setup

### 1. Supabase einrichten

1. Neues Projekt auf [supabase.com](https://supabase.com) erstellen
2. SQL-Migration ausführen: `supabase/migrations/001_initial_schema.sql`
3. URL und Anon-Key kopieren

### 2. Umgebungsvariablen

```bash
cp .env.example .env
# Dann die Werte ausfüllen
```

### 3. Dependencies installieren

```bash
npm install
```

### 4. App starten

```bash
npx expo start
```

### 5. Edge Function deployen

Die Mediation-API läuft als Supabase Edge Function (`supabase/functions/mediate/index.ts`).

```bash
supabase link --project-ref <deine-project-ref>
supabase functions deploy mediate
```

Die Edge Function braucht folgende Secrets (über Supabase Dashboard oder CLI setzen):

- `LLM_API_KEY` – OpenAI API Key
- `LLM_API_URL` – z.B. `https://api.openai.com/v1/chat/completions`
- `LLM_MODEL` – z.B. `gpt-4o`
- `CORS_ALLOWED_ORIGINS` – kommaseparierte Allowlist, z.B. `https://app.example.com,https://staging.example.com`

## CI/CD

Bei Push auf `main` deployt GitHub Actions automatisch:

- Datenbank-Migrationen
- Edge Functions

Benötigte GitHub Actions Secrets:
`SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_ID`, `SUPABASE_DB_PASSWORD`,
`LLM_API_KEY`, `LLM_API_URL`, `LLM_MODEL`, `CORS_ALLOWED_ORIGINS`

## Internationalisierung (i18n)

Die App unterstützt 6 Sprachen: Deutsch, English, Italiano, Français, Русский, Español.

Beim ersten Start wählt der Nutzer seine Sprache. Die Auswahl wird in AsyncStorage gespeichert und kann später geändert werden. Alle UI-Strings, Mediation-Prompts und Sicherheits-Hotlines sind pro Sprache lokalisiert.

Neue Sprache hinzufügen:

1. Neue Datei `src/i18n/locales/<code>.json` anlegen (Struktur von `de.json` kopieren)
2. In `src/i18n/index.ts` importieren und zu `resources` + `SUPPORTED_LANGUAGES` hinzufügen
3. Flagge und Label in `LanguagePickerScreen.tsx` ergänzen

## Mediations-Modi

| Modus              | Kontext          | Was passiert                                         |
| ------------------ | ---------------- | ---------------------------------------------------- |
| PRIVATE_CLARIFY    | Privater Raum    | Zuhören, Bedürfnisse spiegeln, Ich-Sätze vorschlagen |
| SHARED_BRIDGE      | Gemeinsamer Raum | Essenzen beider Seiten neutral zusammenbringen       |
| DEESCALATE_REWRITE | Bei Eskalation   | Würdevolles Umschreiben eskalierender Nachrichten    |

Nach `DEESCALATE_REWRITE` speichert die Edge Function zusätzlich eine `post_conflict_summary`-Essenz als gemeinsame Verlaufs-Zusammenfassung.

## Sicherheit

- **RLS auf allen Tabellen** – Private Daten bleiben privat
- **Output-Validation** – Jede LLM-Antwort wird auf Regelbrüche geprüft
- **Safety Detection** – Erkennung von Selbst-/Fremdgefährdung mit lokalisierten Hotlines
- **Rate Limiting** – Schutz vor Spam und API-Kosten
- **Essenz-Prinzip** – Im gemeinsamen Raum werden nur destillierte Essenzen geteilt, nie Rohtexte

## Tech Stack

| Komponente       | Version |
| ---------------- | ------- |
| Expo SDK         | 55      |
| React Native     | 0.79    |
| React            | 19      |
| React Navigation | 7       |
| Supabase JS      | 2.49+   |
| i18next          | 24      |
| TypeScript       | 5.8     |

## Philosophie

Der Mensch bleibt immer Autor seiner Beziehung.
Der Dritte hält den Raum, bis Menschen ihn selbst wieder halten können.
