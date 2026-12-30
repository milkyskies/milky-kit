---
name: pod
description: Three levels of agents. This chat stays free to talk with the user, one orchestrator agent runs the building, and its workers do each piece on the cheapest model that can finish it. TRIGGER when the user says "orchestrate", "orchestrate this", "/pod", "start an orchestrator", "you talk to me and somebody else builds", or asks for several agents on a plan while they keep talking. Load it before the orchestration skill, which only explains the commands. DO NOT TRIGGER when one small batch can be run from this chat (use shachi), or when the work comes out of GitHub Issues (use frontdesk).
---

# pod

| Level | Who | Does | Model |
|---|---|---|---|
| 1 | This chat | Talks with the user, designs, decides, writes the plan | What the user picked |
| 2 | One orchestrator | Splits the plan, starts workers, answers them, merges, publishes | Opus, medium |
| 3 | Workers | Build one piece each | Sonnet by default, see below |

Load the `orchestration` skill first (`orca skills get orchestration`) for the commands. These rules sit on top and win where the two differ.

## What costs the most

A pod burns more tokens than anything else in this kit. Three rules keep it affordable, and a rule in a brief alone has failed before: on 2026-12-29 every worker ran on Opus high for hours although the brief named the right table. So the level is set by a script and checked by a script.

1. **Workers start only through `scripts/start-worker <kind>`.** The kind picks the model and the effort. The script refuses `--model` and `--effort`.
2. **`scripts/who-runs` shows the level of everybody who is running.** The orchestrator runs it after every start. This chat runs it each time the user asks for progress. It ends with an error when somebody is on high, and then either the reason is known or that worker is replaced after its piece.
3. **A running worker keeps its level.** A follow-up in the same terminal keeps it too. For another level the worker finishes its piece, leaves a note, and a new one starts.

| Kind | Work | Model | Effort |
|---|---|---|---|
| `pattern` | Features in a known pattern, small bugs, pages, content out of a finished plan | Sonnet | medium |
| `routine` | Merging, conflicts, build fixes, measuring, documents, publishing | Sonnet | low |
| `easy` | Mechanical, with a check command and an example to copy | Haiku | none |
| `core` | A new part that others build on, login, access to other people's data | Opus | medium |
| `taste` | How something looks or sounds, texts in another language | Opus | medium |
| `review` | Reviewing `core` work | Opus | medium |

A project's own `### Routing` rows win over this table. `pattern` is the answer in doubt. When Sonnet fails twice at the same thing, that one thing goes up to `core`. Nobody runs on high unless the user or level 1 names the job: `--high "<reason>"`.

## Level 1: this chat

- Design, decisions and the user. It starts no builders and never builds.
- **Answer the user first.** Agent mail comes second.
- The plan is a document in the project with the user's yes in it. A decision goes into the document that owns it, and then to the orchestrator as one mail: what, why, what done looks like, which kind of worker.
- It answers the orchestrator's questions. How the product feels goes to the user in plain words, one question at a time. The rest it decides, and tells the user what it decided.
- It reports what a user can see. It looks at every picture itself before it says that something looks good.
- Spending money, creating or deleting something in an account, a new login: only after the user's yes, at every level. A yes covers what was asked and nothing beside it.

## Level 2: the orchestrator

Start it once, with a brief that names the plan, the rules of the project, this skill, and what still needs the user. Its own notes stand in one file, `state.md`: who runs with which kind, what is next, which mails are answered. A new orchestrator can go on from that file alone.

- **How many workers at once:** 5 to start with. More only when the user says so. The script refuses a start while the computer is overloaded. More workers on a full computer finish less.
- **Who shares files waits.** Two workers in the same files cost more than a free place.
- **One heavy command at a time** over all workers: full tests, builds, browsers. Workers run the type check and the tests of what they changed.
- **A pull request opens when it is ready to merge,** and is merged at once. Nothing waits open for a look. Pictures to choose from are files, not pull requests.
- **Three sentences of mail** when something new can be seen, and a question only when a choice changes the product, with its own pick and one reason. Meanwhile it goes on with everything else.
- It never waits in the foreground and never polls.
- When the usage limit stops the workers, it waits for the reset. It never switches to a key that costs extra.

## Level 3: the workers

A brief gives paths and not contents, and names the files that are theirs, the files of others, a finished example, what done looks like, and the one check to run. The common rules stand once in `common.md` and are not repeated.

- Push after every finished part, so a stop loses nothing.
- Merge `origin/main`, never rebase, never force push.
- A refused login or a missing permission is a stop and a question, never a reason to look for another way in.
- No subagents except `researcher`.
- Report in at most six sentences: the pull request, what works now, what nobody checked.

## The end

When the plan is done: `scripts/who-runs` shows nobody, the copies are removed, `state.md` says what is open, and level 1 tells the user what is new and what was never tested. A chat that has grown long costs more with every message, so the next plan starts with a fresh pod.
