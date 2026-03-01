# Der Dritte

**Ein gemeinsamer digitaler Freund zur Verständigung zwischen Menschen.**

Kein Therapeut. Kein Ratgeber. Kein Richter.
Sondern ein neutraler, ruhiger Dritter, der hilft, Gedanken zu sortieren,
Sprache zu entschärfen und Verständigung möglich zu machen.

---

## Architektur

```
React Native (Expo)
     |
     +-- Supabase (Auth, Postgres, Realtime, RLS)
     |
     +-- LLM API (OpenAI / kompatibel)
     |
     +-- Mediation Engine (Prompts, Guardrails, Essenz-Extraktion)
```

## Projektstruktur

```
der-dritte/
├── App.tsx                          # Einstiegspunkt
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
│   │   └── 001_initial_schema.sql   # Komplettes DB-Schema mit RLS
│   └── functions/
│       └── mediate/
│           └── index.ts             # Edge Function: Mediation-API (Deno)
│
├── server/
│   └── mediate.ts                   # Alternative Server-Route (Express/Vercel)
│
└── src/
    ├── types/index.ts               # Alle TypeScript-Typen
    │
    ├── lib/
    │   ├── supabase.ts              # Supabase Client
    │   ├── db/
    │   │   ├── rooms.ts             # Raum-Queries
    │   │   ├── messages.ts          # Nachrichten-Queries + Realtime
    │   │   └── essences.ts          # Essenz-Queries + Realtime
    │   └── mediation/
    │       ├── index.ts             # Exports
    │       ├── prompts.ts           # Alle System-Prompts (das Herzstueck)
    │       ├── engine.ts            # Mediation-Orchestrierung
    │       └── guardrails.ts        # Safety, Eskalation, Output-Validation
    │
    ├── screens/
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
    │   └── SafetyBanner.tsx         # Sicherheitshinweis
    │
    ├── hooks/
    │   ├── useMessages.ts           # Nachrichten-Hook mit Realtime
    │   ├── useRoom.ts               # Raum-Hook mit Realtime
    │   └── useMediation.ts          # Mediation-API-Hook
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

## CI/CD

Bei Push auf `main` deployt GitHub Actions automatisch:
- Datenbank-Migrationen
- Edge Functions

Benötigte GitHub Actions Secrets:
`SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_ID`, `SUPABASE_DB_PASSWORD`,
`LLM_API_KEY`, `LLM_API_URL`, `LLM_MODEL`

## Mediations-Modi

| Modus | Kontext | Was passiert |
|-------|---------|-------------|
| PRIVATE_CLARIFY | Privater Raum | Zuhören, Bedürfnisse spiegeln, Ich-Sätze vorschlagen |
| SHARED_BRIDGE | Gemeinsamer Raum | Essenzen beider Seiten neutral zusammenbringen |
| DEESCALATE_REWRITE | Bei Eskalation | Würdevolles Umschreiben eskalierender Nachrichten |

## Sicherheit

- **RLS auf allen Tabellen** – Private Daten bleiben privat
- **Output-Validation** – Jede LLM-Antwort wird auf Regelbrüche geprüft
- **Safety Detection** – Erkennung von Selbst-/Fremdgefährdung
- **Rate Limiting** – Schutz vor Spam und API-Kosten
- **Essenz-Prinzip** – Im gemeinsamen Raum werden nur destillierte Essenzen geteilt, nie Rohtexte

## Philosophie

Der Mensch bleibt immer Autor seiner Beziehung.
Der Dritte hält den Raum, bis Menschen ihn selbst wieder halten können.
