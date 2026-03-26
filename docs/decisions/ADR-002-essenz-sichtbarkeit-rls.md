# ADR-002: Essenz-Sichtbarkeit per RLS statt App-Logik

**Status:** Akzeptiert
**Datum:** 2026-03-25

## Kontext

Essence-Karten enthalten sensible emotionale Informationen:

- GFK-Gefühle und Bedürfnisse eines Individuums
- Vertrauensbruch-Signale
- Scham und Integritäts-Themen
- Machtdynamiken und Verwundbarkeit

App-seitige Filterung (Logik im Edge Function) ist angreifbar:

- Direkter API-Zugriff umgeht App-Checks
- Middleware-Fehler können Sichtbarkeit kompromittieren
- Datenlecks schwer nachzuverfolgen

Die klassische Architektur "Fetch alles, filter in App" ist für sensitive mediation data unsicher.

**Betroffene Code-Stelle:**

- `essence-generator.ts` (lines 66+): `formatEssenceContext()` und `SharedEssencePayload`
- `types.ts` (line 70): `EssenceKind = 'needs' | 'summary' | 'hot_topics' | 'gfk_private' | ...`
- `types.ts` (lines 243-247): `DyadMemoryRow` mit `visible_to` und `asymmetry_context` Feldern

## Entscheidung

Essenz-Sichtbarkeit wird auf Supabase-RLS-Ebene (PostgreSQL Row-Level Security) durchgesetzt, nicht in der App-Logik.

Jeder Essence-Record trägt:

1. `visible_to: 'both' | 'mediator_only' | <uuid>` (single-user visibility)
2. `asymmetry_context: boolean` (True bei Power-Imbalance, Zugriff nach mediator-only policy)

RLS-Policies:

- Nutzer A sieht nur Essences mit `visible_to: 'both'` oder `visible_to: <user_a_id>`
- Mediator sieht alle Essences für ihr Room
- Asymmetrische Essences (z. B. Mobbing-Kontext) sind `mediator_only`

## Konsequenzen

### Positiv

- Datenbank erzwingt Sichtbarkeit, nicht App-Code
- Keine SQL-Injections oder Middleware-Fehler können Regeln umgehen
- Audit-Trail: PostgreSQL-Logs zeigen jeden Zugriff
- Skaliert zu mehreren Clients/Mobile-Apps ohne Code-Änderung

### Negativ

- RLS-Policies sind komplex und erfordern sorgfältige Tests
- Performance-Overhead bei komplexen Bedingungen (joins, subqueries)
- Debugging-Tools müssen RLS verstehen
- Migration von bestehendem Code mit app-seitiger Filterung

## Betroffene Dateien

- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/essence-generator.ts` (Essenz-Generierung)
- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/types.ts` (DyadMemoryRow, EssenceKind)
- `supabase/migrations/` (RLS-Policies für essences, dyad_memories)
