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
├── .env.example                     # Umgebungsvariablen-Vorlage
│
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql   # Komplettes DB-Schema mit RLS
│
├── server/
│   └── mediate.ts                   # Server-seitige Mediation-Route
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

### 5. Server (Mediation API)

Die Mediation-Route (`server/mediate.ts`) kann deployed werden als:
- **Supabase Edge Function** (empfohlen)
- **Vercel Serverless Function**
- **Express-Server**

Der Server braucht den `SUPABASE_SERVICE_ROLE_KEY` um Mediator-Nachrichten
ohne RLS-Einschränkungen speichern zu können.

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
