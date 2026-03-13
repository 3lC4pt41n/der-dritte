# Repo-Audit & Vision-Check: "Der Dritte"

**Datum:** 12. März 2026
**Auditor:** Claude Opus 4.6 (Full-Stack-Review)
**Repo-Stand:** Commit `a8ea984` (HEAD)

---

## 1 — Codex-Änderungen prüfen

### Identifizierte Codex-Commits

Die Commits des Autors **"3lC4pt41n"** (6 Commits, `85671fe`–`f2e7fa8`) stammen mit hoher Wahrscheinlichkeit von einem KI-Coding-Assistenten (Codex/Copilot-Workspace). Erkennbar am Benutzernamen, der Batch-Struktur ("batch 1/3, 2/3, 3/3") und dem maschinellen Stil.

| Commit | Beschreibung | Bewertung | Anmerkungen |
|--------|-------------|-----------|-------------|
| `85671fe` | RevenueCat Monetization + Token-System | **6/10** | Solide DB-Migration (002), aber `add_tokens` war zunächst unsicher vom Client aufrufbar. Wurde in 003 gefixt. |
| `ac4fbef` | Purchases Hooks + Library | **6/10** | Funktionale Implementierung, aber `purchases.ts` hatte überflüssige `service_role_key`-Referenz im Client-Bundle (später entfernt). |
| `69ea459` | i18n Locale Files (6 Sprachen) | **7/10** | Gute Abdeckung DE/EN/ES/FR/IT/RU. Mediation-Prompts korrekt integriert. Einige Locale-Dateien hatten fehlerhafte JSON-Struktur (FR, IT, RU – gefixt in `f2e7fa8`). |
| `299997b` | Navigation, Screens, Types, Migration 002 | **5/10** | PaywallScreen mit 450 Zeilen, viel Boilerplate-Duplikation. Types-Erweiterung okay. |
| `6c3850e` | Batch-Fix 1/3: rooms.ts, purchases.ts, Migration 003 | **7/10** | Wichtige Security-Fixes: Token-Minting abgesichert, join_room RPC eingeführt. Gute Arbeit. |
| `4e7a683` | Batch-Fix 2/3: Screens refactored | **6/10** | Realtime-Subscription für Room-Status hinzugefügt, aber erhebliche Code-Duplikation zwischen PrivateRoomScreen und SharedRoomScreen. |
| `d5a954b` | Batch-Fix 3/3: Guardrails multilingual | **7/10** | Guardrails auf 6 Sprachen erweitert. Sinnvoll und gründlich. |
| `f2e7fa8` | Fix locale files + deprecate engine.ts | **7/10** | Aufräumarbeit. Engine korrekt als deprecated markiert. |

### Gesamt-Codex-Bewertung: 6/10

**Positiv:**
- Funktionale Feature-Implementierung (Token-System, Paywall, i18n)
- Security-Nachbesserungen in Batch 3 (Token-Minting, RLS)
- Multilingual Guardrails erweitert

**Negativ / Action Items:**

| Prio | Issue | Datei | Details |
|------|-------|-------|---------|
| P1 | **Massive Code-Duplikation** | `PrivateRoomScreen.tsx` / `SharedRoomScreen.tsx` | ~80% identischer Code (Message-Loading, Realtime-Subs, Send-Flow, Safety-Banner). Sollte in einen gemeinsamen `useChatRoom`-Hook extrahiert werden. |
| P1 | **Legacy Engine-Modul** mit API-Key-Referenz | `src/lib/mediation/engine.ts:34-38` | Datei ist deprecated, referenziert aber noch `EXPO_PUBLIC_LLM_API_KEY`. Sollte komplett entfernt oder als reine Type-Datei aufbewahrt werden. |
| P2 | **Legacy Prompt-Exports** werden beim Import evaluiert | `src/lib/mediation/prompts.ts:17-23` | Die `const`-Exporte (Zeile 17–23) rufen `i18n.t()` zum Modul-Ladezeitpunkt auf — *bevor* die Sprache initialisiert ist. Nur die Funktions-Exporte (Zeile 8–13) sind korrekt. Legacy-Exporte entfernen. |
| P2 | **Error Swallowing** in `storeLanguage` | `src/i18n/index.ts:40` | Leerer `catch`-Block. Mindestens `console.warn` loggen. |
| P2 | **Fehlende TypeScript-Striktheit** | `src/screens/SharedRoomScreen.tsx:251` | `data` wird als `{ suggested_rewrites?: string[] }` gecastet, ohne Validierung der API-Antwort. |

---

## 2 — Supabase-Anbindung

### Konfiguration

| Aspekt | Status | Details |
|--------|--------|---------|
| `supabase/config.toml` | ✅ Vorhanden | Korrekt: API, DB (PG 17), Auth konfiguriert. JWT-Verification für Edge Function aktiviert. |
| Environment-Variablen | ✅ Korrekt | `.env.example` referenziert `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL`. Kein `SERVICE_ROLE_KEY` im Client (gut!). |
| Client-Initialisierung | ✅ Singleton | `src/lib/supabase.ts` erstellt genau einen Client mit `createClient`. AsyncStorage für Auth-Persistenz, Realtime konfiguriert. Sauber. |
| Edge Function Secrets | ✅ | `LLM_API_KEY`, `LLM_API_URL`, `LLM_MODEL` über `supabase secrets set` in CI. |

### RLS (Row Level Security) — Bewertung: 8/10

| Tabelle | RLS | Policies | Bewertung |
|---------|-----|----------|-----------|
| `profiles` | ✅ | Eigenes Profil + Raumteilnehmer-Sichtbarkeit | Gut |
| `rooms` | ✅ | Select nur für Teilnehmer, Insert nur Creator, Update nur Creator | Gut |
| `room_participants` | ✅ | Select für Raumteilnehmer, Insert nur eigener User | Gut |
| `threads` | ✅ | Scope-basiert (private_a nur A, private_b nur B, shared für beide) | Sehr gut |
| `messages` | ✅ | Lesen erbt Thread-Sichtbarkeit, Senden nur User in eigenem Thread | Sehr gut |
| `essences` | ✅ | Eigene + raumbezogene Essenzen sichtbar | Gut |
| `user_tokens` | ✅ | Nur eigene Tokens sichtbar/erstellbar | Gut |
| `token_transactions` | ✅ | Nur eigene Transaktionen lesbar | Gut |

**Kritische Erkenntnis:** `add_tokens_internal` und `refill_subscription_tokens` haben korrekt `REVOKE EXECUTE` für `anon` und `authenticated`. `consume_token` prüft `auth.uid() != p_user_id`. Das ist **korrekt abgesichert**.

**P2-Issue:** `essences` hat keine INSERT-Policy für `authenticated`. Inserts kommen nur vom `service_role` (Edge Function). Das ist korrekt, aber eine explizite Deny-Policy wäre klarer.

### Migrations — Bewertung: 7/10

| Migration | Status | Anmerkung |
|-----------|--------|-----------|
| 001_initial_schema | ✅ | Sauberes Schema |
| 002_token_system | ✅ | Token-Logik korrekt |
| 003_fixes | ✅ | Security-Hardening |
| 004_join_room_error_precision | ✅ | Deterministische Fehlermeldungen |
| 3x remote_history_sync | ⚠️ | Placeholder-Migrations für History-Drift. Funktioniert, aber zeigt, dass die Remote-DB Migrations enthält, die lokal nicht nachvollziehbar sind. |

**P1-Issue:** Die drei `remote_history_sync`-Placeholder sind ein Workaround. Langfristig sollte die Migration-History zwischen lokal und remote vollständig synchronisiert werden (z.B. durch `supabase db pull`).

### Edge Function (`mediate`) — Bewertung: 8/10

Die Edge Function ist gut strukturiert: Auth-Check → Safety → Eskalation → Mode-Selection → LLM-Call → Output-Validation → DB-Persist → Essenz-Extraktion.

**P2-Issues:**
- Deno-Imports nutzen feste Versionen (`std@0.177.0`, `supabase-js@2.45.0`), sollten auf aktuelle Versionen geprüft werden.
- Safety-Patterns in der Edge Function decken nur Deutsch ab (im Gegensatz zu den mehrsprachigen Client-Guardrails). **P1: Edge Function Guardrails müssen multilingual werden.**
- CORS ist `Access-Control-Allow-Origin: *` — für Produktion zu weit. Sollte auf die App-Domain beschränkt werden.

### Supabase-Gesamt: 7/10

---

## 3 — GitHub Actions

### Workflow-Übersicht

| Workflow | Trigger | Status |
|----------|---------|--------|
| `ci.yml` | Push main/develop + PRs | ✅ Funktional |
| `supabase-deploy.yml` | Push main (supabase/**) | ⚠️ Resilient, aber mit Workaround |
| `lint-pr.yml` | PRs | ✅ Funktional |

### Supabase-Deploy: Analyse

Die Action (`supabase-deploy.yml`) hat einen eingebauten Workaround: Wenn `supabase db push` wegen Migration-Drift fehlschlägt, wird der Fehler erkannt und als Warning (nicht Error) behandelt (Zeile 38). Das ist clever, aber verdeckt potenzielle Probleme.

**Root Cause des ursprünglichen Problems:**
Die Remote-DB hat Migrations, die lokal nicht existierten. Die drei `remote_history_sync`-Placeholder-Dateien wurden als Workaround erstellt (`393855f`), und die CI wurde resilient gemacht (`a5c8cc8`).

**Aktueller Status:** Die Action sollte jetzt **grün** sein, weil:
1. Die Placeholder-Migrations den History-Drift abdecken
2. Der Fallback unbekannte Drift-Fehler abfängt
3. Edge Function Deploy und Secrets-Setting sind korrekt konfiguriert

**Empfohlener Fix für langfristige Stabilität:**

```yaml
# In supabase-deploy.yml, Zeile 28-45 ersetzen durch:
      - name: Push database migrations
        run: supabase db push
```

...aber NUR nachdem die Migration-History vollständig bereinigt ist. Bis dahin ist der aktuelle Workaround akzeptabel.

**P2-Issue:** `actions/checkout@v6` und `supabase/setup-cli@v1` mit `version: latest` — sollte auf eine feste Version gepinnt werden für Reproduzierbarkeit.

**P1-Issue:** Die Edge Function wird nur als `mediate` deployed. Wenn weitere Functions hinzukommen, muss der Deploy-Schritt erweitert werden. Aktuell ist das kein Problem.

### GitHub Actions Gesamt: 🟡 (funktional mit Workaround) → empfohlen: Migration-History bereinigen, dann Workaround entfernen.

---

## 4 — Vision-Alignment-Check

### 4.1 Feature-Alignment

| Vision-Bereich | Code-Feature | Status |
|---------------|-------------|--------|
| **A) Individueller Raum** | `PrivateRoomScreen` + Thread-Scope `private_a`/`private_b` + RLS | ✅ Vollständig implementiert |
| **A) Ungefiltert, ehrlich** | RLS schützt private Threads. Andere Person sieht nichts. | ✅ Korrekt |
| **A) Klarheit vor Kommunikation** | `PRIVATE_CLARIFY_PROMPT`: spiegelt, benennt Bedürfnisse, Ich-Sätze | ✅ Sehr gut umgesetzt |
| **B) Gemeinsamer Raum** | `SharedRoomScreen` + Thread-Scope `shared` | ✅ Implementiert |
| **B) Essenz beider Seiten** | Essenz-Extraktion + Essenz-Kontext im Shared Bridge | ✅ Kernfeature implementiert |
| **B) Bedürfnisse statt Vorwürfe** | `SHARED_BRIDGE_PROMPT`: neutral, Bedürfnisse hervorheben | ✅ Gut |
| **B) Verstehen vor Reaktion** | Mediator antwortet moderierend, nicht die User direkt | ✅ |
| **C) Vermittlungsmodus** | `DEESCALATE_REWRITE` + `suggested_rewrites` | ✅ Implementiert |
| **C) Gesprächseinstiege** | Im Shared Bridge Prompt: "2 Gesprächseinstiege vorschlagen" | ✅ |
| **C) Formulierungsalternativen** | Rewrite-Chips in SharedRoomScreen | ✅ |
| **C) Zusammenfassungen** | Essenz-System (needs, summary, hot_topics) | ✅ |

**Features im Code, die NICHT in der Vision stehen:**

| Feature | Bewertung |
|---------|-----------|
| **Token/Paywall-System** (RevenueCat) | Sinnvolle Ergänzung für Monetarisierung. Nicht in der Vision, aber für den Betrieb notwendig. **Vision sollte ergänzt werden.** |
| **Safety/Hotline-Banner** | Ethisch wichtig und richtig. Gehört in "Haltung & Ethik". **Vision sollte ergänzt werden.** |
| **Room Lifecycle** (paused/closed) | Technisch notwendig, nicht visionär. Okay. |
| **i18n (6 Sprachen)** | Erweitert die Reichweite. Nicht in der Vision, aber sinnvoll. |

**Vision-Bereiche, die im Code FEHLEN:**

| Lücke | Schwere | Details |
|-------|---------|---------|
| **Essenz-Anzeige im UI** | P1 | `EssenceCard.tsx` existiert, wird aber nirgends eingebunden! Weder RoomOverview noch SharedRoom zeigen Essenzen an. Das ist eine Kernfunktion der Vision (Zusammenfassen). |
| **Agreements-Essenz** | P2 | Der Essenz-Typ `agreements` (Gemeinsamkeiten) existiert im Schema, wird aber nie erzeugt. Im Shared Bridge wäre das wertvoll. |
| **Bridge-Essenz** | P2 | Typ `bridge` (Brückentext) existiert im Schema, wird nie erzeugt. |
| **Zusammenfassungen nach Konflikten** (Vision C) | P2 | Es gibt keine explizite "Post-Conflict Summary"-Funktion. Die Essenz-Extraktion läuft fortlaufend, aber eine bewusste Zusammenfassung nach Eskalation fehlt. |

### 4.2 Ton & Haltung der LLM-Prompts

Ich habe **alle** System-Prompts geprüft — sowohl die i18n-Strings in `de.json` als auch die Edge Function:

**SYSTEM_IDENTITY (Edge Function):**
- ✅ "KEIN Therapeut. KEIN Ratgeber. KEIN Richter."
- ✅ "Du urteilst nie. Du diagnostizierst nie."
- ✅ "Keine Emojis. Kein übertriebenes Mitgefühl."
- ✅ Sprachstil: "klar, warm, ruhig"

**PRIVATE_CLARIFY_PROMPT:**
- ✅ "Neutral spiegeln"
- ✅ "Bedürfnisse benennen (nicht deuten, sondern anbieten)"
- ✅ "Wut anerkennen, nicht beschwichtigen"
- ✅ "NIEMALS vorschlagen, was die andere Person denken könnte"
- ✅ Max 150 Wörter → fördert Langsamkeit/Klarheit

**SHARED_BRIDGE_PROMPT:**
- ✅ "Absolute Neutralität"
- ✅ "NIEMALS wörtlich aus privaten Räumen zitieren"
- ✅ "Überschneidungen hervorheben" → Zusammenfassen
- ✅ "2 Gesprächseinstiege vorschlagen" → Strukturieren

**DEESCALATE_REWRITE_PROMPT:**
- ✅ "KERN der Aussage bewahren"
- ✅ "Kein Urteil über die ursprüngliche Nachricht"
- ✅ "Ich-Botschaften"
- ✅ Max 80 Wörter → Entschärfen

**ESSENCE_EXTRACTION_PROMPT:**
- ✅ "Formuliere ALLES so, dass es der anderen Person gezeigt werden könnte, ohne zu verletzen"

**SAFETY_RESPONSE:**
- ✅ "Ich bin kein Mensch" → Keine Therapeuten-Rolle
- ✅ Konkrete Hilfsangebote (Telefonseelsorge, Hilfetelefon Gewalt)
- ✅ "Du bist nicht allein." → Würde

**Guardrails (Forbidden Patterns):**
- ✅ Diagnosen blockiert (Depression, Angststörung, Narzissmus, etc.)
- ✅ Schuldzuweisungen blockiert
- ✅ "Du hast recht/unrecht" blockiert
- ✅ "Du solltest dich trennen" blockiert
- ✅ Mehrsprachig (DE, EN, ES, FR, IT, RU)

### Verstöße gegen Ethik-Leitplanken: **Keine gefunden.**

Die Prompts sind bemerkenswert konsistent mit der Vision. Der Ton ist durchgehend neutral, wohlwollend, und nicht wertend. Die vier Kernfunktionen sind klar abgebildet:

| Kernfunktion | Prompt-Umsetzung |
|-------------|-----------------|
| Übersetzen | Private Clarify: "Was ich bei dir höre..." |
| Zusammenfassen | Essenz-Extraktion + Shared Bridge |
| Entschärfen | Deescalate Rewrite |
| Strukturieren | Shared Bridge: "Das gemeinsame Thema benennen" |

**Einzige Einschränkung:** Die i18n-Prompts (`de.json` Zeile 168–174) weichen leicht von den Edge Function Prompts ab (die Edge Function ist ausführlicher und strenger). **P1: Die Prompts sollten aus einer einzigen Quelle kommen.** Aktuell gibt es zwei Versionen — die im Client (über i18n) und die in der Edge Function. Da die Mediation über die Edge Function läuft, sind die Client-Prompts effektiv nur für lokale Fallback-Szenarien relevant (die es nicht mehr geben sollte, da engine.ts deprecated ist).

### 4.3 Empfehlung: Vision anpassen oder Entwicklung korrigieren?

**Beides.**

**Vision anpassen:**
- Token/Monetarisierung aufnehmen (das Produkt braucht ein Geschäftsmodell)
- Safety-System als Teil der Ethik-Leitplanken dokumentieren
- Mehrsprachigkeit als Feature der Vision erwähnen

**Entwicklung korrigieren:**
- EssenceCard muss im UI sichtbar werden (P1)
- Agreements- und Bridge-Essenzen aktivieren (P2)
- Post-Conflict-Zusammenfassung als Feature umsetzen (P2)
- Edge Function Guardrails multilingual machen (P1)

### Vision-Alignment Gesamt: 8/10

---

## 5 — Zusammenfassung

| Bereich | Bewertung | Top-Issue | Empfohlene Aktion |
|---------|-----------|-----------|-------------------|
| Codex-Änderungen | **6/10** | Massive Code-Duplikation Private/Shared Screen | Gemeinsamen `useChatRoom` Hook extrahieren |
| Supabase-Anbindung | **7/10** | Edge Function Safety nur Deutsch | Guardrails in Edge Function multilingual machen |
| GitHub Action | **🟡→🟢** | Migration-History Drift (Workaround aktiv) | Migration-History bereinigen, Workaround entfernen |
| Vision-Alignment | **8/10** | EssenceCard existiert aber wird nie angezeigt | EssenceCard in RoomOverview/SharedRoom einbinden |
| **Gesamt** | **7/10** | | |

### Priorisierte Action Items

**P0 (sofort):**
- Keine kritischen Blocker. Die App ist funktional.

**P1 (nächster Sprint):**
1. **EssenceCard im UI einbinden** — Kernfeature der Vision, Code existiert bereits
2. **Edge Function Guardrails multilingual** — Safety/Forbidden Patterns in der Edge Function decken nur DE ab, Client-Guardrails aber 6 Sprachen
3. **Code-Duplikation auflösen** — `useChatRoom` Hook aus Private/SharedRoomScreen extrahieren
4. **Prompt-Quelle vereinheitlichen** — Entweder Edge Function ODER i18n als Single Source of Truth
5. **Legacy `engine.ts` entfernen** — Deprecated, enthält API-Key-Referenz, wird nicht genutzt
6. **Legacy Prompt-Exports entfernen** — `prompts.ts` Zeile 17–23 evaluieren i18n zu früh

**P2 (Backlog):**
1. Migration-History bereinigen und CI-Workaround entfernen
2. Agreements- und Bridge-Essenzen implementieren
3. Post-Conflict-Summary Feature
4. CORS in Edge Function einschränken
5. Deno-Import-Versionen aktualisieren
6. Supabase CLI Version in CI pinnen
7. Error Swallowing in i18n `storeLanguage` fixen
8. Vision Paper um Monetarisierung, Safety und i18n ergänzen
