# Der Dritte – Backlog

---

## i18n

### Namespace-Splitting

Aktuell liegt alles in einer großen JSON-Datei pro Sprache (~400 Zeilen, 30+ Sektionen). Bei wachsendem Feature-Umfang wird das unübersichtlich und verhindert Lazy Loading. Refactoring auf i18next-Namespaces (z.B. `auth.json`, `chat.json`, `mediation.json`, `paywall.json` pro Sprache), sodass nur die Übersetzungen geladen werden, die gerade gebraucht werden.

### Translation Management System (TMS)

Bei 21 Sprachen ist manuelles Pflegen von JSON-Dateien fehleranfällig. Evaluation und Einführung eines TMS wie Crowdin, Lokalise oder Phrase. Damit lassen sich fehlende Keys automatisch erkennen, Übersetzer können direkt im Tool arbeiten, und es gibt Review-Workflows.

### Übersetzungsqualität prüfen

Klären, welche Sprachen maschinell übersetzt sind und welche professionell geprüft wurden. Besonders kritisch: die Mediation-Prompts, da sie die AI-Qualität direkt beeinflussen. Für Kernsprachen (DE, EN + Top-Märkte) professionelles Lektorat einplanen. Für die restlichen Sprachen mindestens ein Native-Speaker-Review.

### Pluralisierung korrekt umsetzen

i18next unterstützt sprachspezifische Pluralregeln (`_one`, `_other`, `_few`, `_many`). Prüfen, ob diese konsequent genutzt werden – besonders für Sprachen mit komplexen Regeln wie Polnisch (3 Formen), Arabisch (6 Formen) und Russisch (3 Formen). Fehlende Pluralformen ergänzen.

### Locale-Varianten für Zielmärkte

Aktuell gibt es z.B. nur `es` (Spanisch) ohne Unterscheidung zwischen `es-ES` und `es-MX`, und `pt` ohne `pt-BR` vs. `pt-PT`. Je nach Marktfokus regionale Varianten anlegen – zumindest für Sprachen, bei denen die Unterschiede relevant sind (Vokabular, Formalität, Währung/Datums-Formate).

### ICU MessageFormat evaluieren

Für komplexere Interpolationen (Geschlecht, Pluralisierung, Select-Statements) prüfen, ob ein Wechsel zu ICU MessageFormat sinnvoll wäre. i18next unterstützt das via `i18next-icu`-Plugin. Vorteil: ein einheitliches, standardisiertes Format, das auch von den meisten TMS-Tools nativ unterstützt wird.

### Automatisierte Vollständigkeitsprüfung

CI-Check einrichten, der bei jedem PR prüft, ob alle Translation Keys in allen 21 Sprachen vorhanden sind. Fehlende Keys = Build-Warnung oder -Fehler. Tools: `i18next-parser` oder ein Custom-Script, das die Key-Sets aller Locale-Dateien vergleicht.

### Kontextuelle Metadaten für Übersetzer

Translation Keys allein reichen oft nicht, damit Übersetzer den Kontext verstehen. Beschreibungen/Screenshots pro Key bereitstellen (die meisten TMS-Tools unterstützen das). Besonders wichtig für kurze Strings wie `"ok"`, `"back"`, `"send"`, die je nach Kontext unterschiedlich übersetzt werden.

### Fallback-Kette verfeinern

Aktuell ist Deutsch die einzige Fallback-Sprache. Für regionale Varianten wäre eine Kette sinnvoll, z.B. `pt-BR → pt → en → de`. So sieht ein brasilianischer User zumindest portugiesische Texte, auch wenn `pt-BR`-spezifische Keys fehlen.

### RTL-Testing systematisieren

Es gibt 4 RTL-Sprachen (ar, he, fa, ur). Prüfen, ob alle Screens und Komponenten korrekt im RTL-Modus dargestellt werden – inklusive Padding, Margins, Icons, Animationen und Navigationsrichtung. Idealerweise automatisierte Visual-Regression-Tests für RTL.

---

## Prompt Engineering & Versionierung

### Prompt-Content von Code trennen

Aktuell sind alle Prompts direkt in TypeScript-Dateien eingebettet (`supabase/functions/mediate/prompts/*.ts`). Jede Textänderung erfordert ein volles Edge-Function-Deployment. Prompts in eine eigene Datenstruktur auslagern – entweder eine Supabase-Tabelle (`prompt_versions` mit Spalten: `id`, `mode`, `version`, `language`, `content`, `created_at`, `is_active`) oder separate Markdown/YAML-Dateien, die unabhängig vom Code geladen werden. So lassen sich Prompt-Änderungen ohne Code-Deployment ausrollen.

### Echte Versionierung mit Rollback

Das bestehende `PROMPT_VERSIONS`-Objekt (`private_intake:v2.1` etc.) ist rein informativ – es gibt keinen Mechanismus, um zu einer älteren Version zurückzukehren. Implementierung eines Prompt-Registries, in dem jede Version persistent gespeichert wird. Aktive Version per Flag steuerbar, sodass bei Qualitätsproblemen sofort auf die vorherige Version zurückgeschaltet werden kann, ohne Deployment.

### A/B-Testing für Prompts

Infrastruktur schaffen, um zwei Prompt-Versionen parallel zu testen. Integration mit bestehendem PostHog-Setup (wird bereits für Memory-Feature genutzt). Metriken definieren: z.B. Mediations-Abschlussrate, User-Zufriedenheit, Eskalationsquote, durchschnittliche Anzahl Turns bis Essenz. So lassen sich Prompt-Verbesserungen datengetrieben validieren, statt nach Bauchgefühl.

### Automatisiertes Prompt-Eval-Framework

Aktuell gibt es einen manuellen „Prompt Seal"-Score (9.5/10 aus Round 7), aber keinen automatisierten Prozess. Aufbau einer Eval-Pipeline: Testszenarien definieren (z.B. 50 repräsentative Gesprächsverläufe), nach jeder Prompt-Änderung automatisch durchlaufen lassen, und gegen definierte Kriterien bewerten (Tonalität, Neutralität, keine Diagnosen, keine Schuldzuweisungen, Sprachqualität). Kann als CI-Step oder als separates Tool laufen.

### Sprachspezifische Prompts statt nur DE/EN

Aktuell gibt es eine binäre Weiche: `isGermanLanguage()` → deutsche Prompts, alles andere → englische Prompts. Das heißt, ein türkischer User bekommt englische Systemprompts und das LLM muss selbst in die richtige Sprache wechseln. Für Kernmärkte eigene Prompt-Versionen erstellen, die kulturelle Nuancen und sprachspezifische Kommunikationsmuster berücksichtigen. Mindestens für die Top-5-Sprachen nach Nutzerzahl.

### Prompt-Changelog & Review-Prozess

Dedizierter Review-Prozess für Prompt-Änderungen einführen. Prompt-Dateien sind aktuell normaler Code und werden im gleichen PR wie Feature-Code reviewed. Besser: eigene PRs für Prompt-Änderungen mit Pflicht-Changelog (was wurde geändert, warum, erwartete Auswirkung). Idealerweise ein `PROMPT_CHANGELOG.md` im Repo, das jede Änderung mit Datum, Version und Begründung dokumentiert.

### Prompt-Komposition dokumentieren

Die aktuelle Prompt-Architektur (System Identity → Stage Instructions → Overlays → Context) ist gut durchdacht, aber nur aus dem Code ableitbar. Eine visuelle Dokumentation erstellen, die zeigt, welche Bausteine in welcher Reihenfolge zusammengesetzt werden und wie sie interagieren. Hilft neuen Teammitgliedern und verhindert, dass Änderungen an einem Baustein unbeabsichtigte Seiteneffekte in einem anderen haben.

### Token-Budget-Monitoring

Prompts wachsen über Zeit. Monitoring einrichten, das pro Mediations-Modus trackt: System-Prompt-Tokens, Kontext-Tokens, verbleibende Tokens für die Antwort. Alerts bei Überschreitung definierter Schwellenwerte. Verhindert, dass ein Prompt-Update versehentlich den Kontext-Platz für Gesprächshistorie reduziert.

### Prompt Injection Hardening erweitern

Es gibt bereits einen Guardrail im deutschen System-Prompt. Diesen systematisch auf alle Sprachen ausweiten und regelmäßig mit adversarialen Testfällen prüfen. Red-Teaming-Sessions einplanen, in denen versucht wird, die Mediator-Rolle zu brechen – besonders in Sprachen, die weniger gut getestet sind.

### Forbidden-Output-Patterns pflegen

Die ~50 Regex-Patterns in `llm.ts` für verbotene Outputs (Diagnosen, Schuldzuweisungen etc.) sind ein starker Guardrail. Diese in eine eigene, versionierte Konfigurationsdatei auslagern, mit Tests, die sicherstellen, dass jedes Pattern auch greift. Regelmäßig erweitern basierend auf tatsächlichen Vorfällen aus Production-Logs.
