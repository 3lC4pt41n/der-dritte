# Der Dritte – Product Understanding

## What is Der Dritte?

**Der Dritte** (German: "The Third One") is an AI-mediated communication app designed to help two people resolve conflicts or improve understanding through structured dialogue. The app is built on **Gewaltfreie Kommunikation (GFK)**, also known as Non-Violent Communication (NVC).

### Core Metaphor

Instead of two people facing off alone, they bring in a neutral third party—the AI—who:

- Helps each person clarify their own thoughts & feelings (private phase)
- Guides them to express needs rather than blame (GFK principles)
- Moderates safe dialogue between them (shared phase)
- Suggests compromises and common ground

The app is **not therapy**, but a structured communication tool for couples, coworkers, family members, or anyone navigating conflict.

---

## The User Journey

### Step 1: Create a Room (Person A)

Person A opens the app and creates a room. They receive:

- A unique **invite code** (e.g., `AXBQ-2K9F`)
- A **private conversation thread** with Der Dritte

_Example:_ Sarah wants to talk with her partner Mark about household chores. She creates a room and shares the code.

### Step 2: Person A's Private Phase

In their private room, Sarah talks with Der Dritte:

**Sarah:** "Mark never does his share of the dishes. It makes me so angry."

**Der Dritte:** "I hear your frustration. Let me ask: what specifically happened with the dishes, and what feeling came up for you?"

**Sarah:** "This morning I woke up and the sink was still full from dinner. I felt... disrespected, I think."

**Der Dritte:** "Being disrespected is painful. What's important to you about shared household care?"

**Sarah:** "I need to feel like we're a team. That we both care about our shared space."

Der Dritte helps Sarah move from blame ("Mark never does") to observation ("the sink was full") → feelings ("disrespected") → underlying needs ("teamwork, shared care").

### Step 3: Person B Joins (Person B)

Mark gets the invite code and joins the app. He enters his own **separate private conversation** with Der Dritte—not able to see what Sarah said.

**Mark:** "Sarah keeps complaining about dishes. I feel attacked."

**Der Dritte:** "Feeling attacked is hard. Let's look at what's really important to you about your home and relationship."

Mark also clarifies his perspective, feelings, and needs through the same GFK framework.

### Step 4: Both Mark Readiness (Private Phase → Ready Phase)

When both Sarah and Mark feel ready to talk together (the app guides them), they mark themselves as "ready." The room transitions to **ready_phase**.

- Their private threads remain accessible for last-minute thoughts
- A shared conversation space is prepared
- Both see that the other is ready

### Step 5: Shared Room Opens (Ready Phase → Shared Active)

Either person activates the shared room. Now:

- A **shared thread** opens
- Der Dritte is present as a neutral moderator
- **Messages are translated automatically** (if needed)
- Both people can see filtered essence cards summarizing what they each shared

**Example exchange:**

**Sarah:** "Mark, I've been frustrated because the dishes feel like a symbol that we're not on the same team."

**Der Dritte:** _[To Mark, if needed, in his language]_ Sarah says the dishes are about teamwork, not just chores. Mark, what do you hear her saying is important?

**Mark:** "I think I've been defensive because I feel judged. But I do care about the kitchen."

**Der Dritte:** "You both care about your shared space and feel unheard. Let's focus on what you each need..."

Der Dritte guides them toward shared observations and next steps, preventing defensiveness and blame-cycling.

### Step 6: Essence Card Summary

At the end, an **essence card** is generated:

- **Observation:** "Sarah and Mark both value a clean, shared kitchen and feel the household work is not balanced."
- **Sarah's Feelings:** Disrespected, overwhelmed
- **Sarah's Needs:** Teamwork, shared care, appreciation
- **Mark's Feelings:** Defensive, judged
- **Mark's Needs:** Autonomy, understanding, acceptance
- **Common Ground:** Both want a functional, pleasant home; both care about their relationship
- **Next Step:** "Create a shared chore chart and check in weekly. Mark will lead Tuesday's kitchen cleanup; Sarah will lead Saturday's."

### Step 7: Close

The conversation is archived. Both can review the essence card timeline to see how their dialogue evolved.

---

## Key Product Principles

### 1. Privacy First

Each person's private conversation is **never shown unfiltered** to the other. Der Dritte extracts insights (feelings, needs) but reframes them neutrally. This protects vulnerable moments.

**Example:** Sarah says "Mark is lazy." Der Dritte hears "needs teamwork" and asks the other person "What's important to you about shared responsibility?" —not "Sarah thinks you're lazy."

### 2. Neutrality

Der Dritte **never takes sides**. It:

- Validates both people's feelings equally
- Asks clarifying questions rather than judging
- Reframes blame as unmet needs
- Suggests compromises, not winners

### 3. Safety First

If Der Dritte detects:

- Suicidal ideation
- Abuse escalation
- Crisis language

It:

- Pauses the mediation
- Provides mental health hotline numbers
- Alerts the user to seek immediate help
- **Does not** judge or report to authorities (app is peer-to-peer)

### 4. GFK-Based Structure

Every mediation follows the **5-layer GFK model**:

1. **Observation** — What happened? (facts, no judgment)
2. **Feelings** — What emotions arose? (I felt, I didn't feel)
3. **Needs** — What's important? (autonomy, respect, connection)
4. **Common Ground** — Where do we agree? (both want X)
5. **Next Step** — What's the path forward? (concrete, mutual)

### 5. Bilingual & Accessible

- **Automatic translation** in shared rooms (respects user's language preference)
- Essence cards stored in both languages
- Supports: German, English, Spanish, French, Italian, Russian
- Each person can write in their native language; Der Dritte bridges

---

## Supported Languages

| Language | Code | Status          |
| -------- | ---- | --------------- |
| German   | `de` | Fully supported |
| English  | `en` | Fully supported |
| Spanish  | `es` | Fully supported |
| French   | `fr` | Fully supported |
| Italian  | `it` | Fully supported |
| Russian  | `ru` | Fully supported |

**Mediation languages:** Der Dritte responds in the user's preferred language. In shared rooms, messages are auto-translated so both parties understand.

---

## Room Lifecycle Summary

```
┌─────────────────────────────────────────┐
│ WAITING                                 │
│ - Person A created room                 │
│ - Person A in private_a thread          │
│ - Invite code ready                     │
└────────────┬────────────────────────────┘
             │ Person B joins (invite code)
             ▼
┌─────────────────────────────────────────┐
│ PRIVATE_PHASE                           │
│ - Person A + B both in private threads  │
│ - No cross-visibility                   │
│ - Der Dritte helps each clarify         │
└────────────┬────────────────────────────┘
             │ Both mark ready
             ▼
┌─────────────────────────────────────────┐
│ READY_PHASE                             │
│ - Both ready for shared conversation    │
│ - Last-minute private edits allowed     │
│ - Shared thread not yet open            │
└────────────┬────────────────────────────┘
             │ Either person activates
             ▼
┌─────────────────────────────────────────┐
│ SHARED_ACTIVE                           │
│ - Shared thread now visible to both     │
│ - Mediated dialogue happens here        │
│ - Der Dritte moderates & translates     │
│ - Essence cards generated               │
└────────────┬────────────────────────────┘
             │ Either person closes
             ▼
┌─────────────────────────────────────────┐
│ CLOSED                                  │
│ - Conversation archived                 │
│ - Essence timeline available for review │
│ - No further mediation                  │
└─────────────────────────────────────────┘

At any state → PAUSED (pause request) → Previous state (resume)
```

---

## Typical Conversation Arc

### Early (Private Phase)

**Goal:** Clarification & emotional safety

- Der Dritte asks open questions: "What happened? How did it make you feel?"
- User vents, Der Dritte validates
- Feelings and needs emerge

### Middle (Ready → Shared Transition)

**Goal:** Readiness & bridge-building

- App nudges: "Are you ready to talk with [partner]?"
- Der Dritte summarizes each person's needs (without blaming)
- Both review essence cards to see they're heard

### Late (Shared Phase)

**Goal:** Dialogue & solutions

- Moderated conversation: turn-taking, translation if needed
- Der Dritte reframes defensiveness into curiosity
- Suggests compromises based on both people's needs
- Generates final essence card with agreed next steps

---

## Example: Sarah & Mark's Essence Card

**Trigger:** After shared mediation phase

**Observation:** Sarah and Mark both value a well-maintained kitchen as part of their shared home. The dishes have become a symbol of whether they're pulling together as a team.

**Sarah's Feelings:** Disrespected, overwhelmed, taken for granted

**Sarah's Needs:** To feel teamwork and mutual care; to know her efforts are noticed

**Mark's Feelings:** Defensive, judged, unappreciated

**Mark's Needs:** To feel trusted and autonomous; to be accepted as he is

**Common Ground:** Both love their home and each other. Both want a pleasant kitchen. Both want to feel valued.

**Next Step:**

1. Create a shared chore chart: Sarah leads Saturdays, Mark leads Tuesdays, midweek cleanup is shared
2. Weekly 10-minute check-in on how it's working (every Sunday evening)
3. Celebrate wins: "You did the dishes without being asked—thank you"

---

## Why This Matters

**Without Der Dritte:** Two people argue, neither feels heard, resentment builds.

**With Der Dritte:**

- Both feel their perspective is validated
- Blame shifts to shared problem-solving
- Underlying needs are acknowledged
- Concrete, mutual next steps replace vague frustration
- Relationship improves, not just the dishes

---

## In One Sentence

**Der Dritte is a peer-to-peer conflict resolution assistant that helps two people move from blame to empathy using GFK principles, mediated by AI, in a bilingual, safe environment.**
