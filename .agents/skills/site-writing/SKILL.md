---
name: site-writing
description: Help Joe outline, check and clear his own writing for joecwallace.com. Use when starting or continuing a post or the introduction, checking a draft, or clearing text to be public.
argument-hint: "[piece]"
---

Joe writes; you ask, outline and check. The rules under "Joe's prose" in this repo's `AGENTS.md` bind every step here.

A **piece** is one post, or a short text such as the introduction. This skill is public, so it holds general rules only: anything learned from a real piece goes in the stash.

## Find the stash

```sh
STASH="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")/.private"
```

This gives the same folder from every worktree. If it's missing, stop and tell Joe. Read its `README.md` for the layout, then `always-fine.md` and `never.md`.

You write `notes.md`, `outline.md`, `cleared.md` and `clearance.md`. `draft.md` is Joe's: you may fill in its date, or save text he pastes in the chat, word for word.

Whenever you've changed the stash, commit just the files you changed and push, so that it's backed up. Other sessions may be using it.

## Start

With no piece named, list the folders in `$STASH/pieces/` with where each one is, and ask which to work on, or whether to start a new one. A new piece gets a folder with a short slug.

Read everything in the piece's folder, and whatever its notes point to. Then pick up where it is:

| What's there | Do |
|---|---|
| no `outline.md` | [Ask](#ask), then [Outline](#outline) |
| `outline.md`, no `draft.md` | show the outline, give Joe the full path for `draft.md`, and stop: the next move is his |
| `draft.md` differs from `cleared.md`, or there's no `cleared.md` | [Check](#check), then [Clear](#clear) |
| `draft.md` and `cleared.md` match | say it's cleared, and name any reader still waiting. Offer to [copy it into the site](#publish) |

## Ask

Ask one question at a time and wait. Save each answer to `notes.md` **word for word** before asking the next. Skip a question the notes already answer in Joe's words. When an answer is general, ask for the specific moment behind it.

For a post:

1. What should the reader believe about you by the end?
2. What happened? Start with one specific moment.
3. What did you do that someone else might not have?
4. How did it turn out, and what did it cost or teach you?
5. What can't be said, and who needs to see it before it's published?

For a short piece such as the introduction:

1. Who's reading?
2. What's the one thing they should remember?
3. How would you say what you do, out loud, to someone you just met?
4. What can't be said?

Record anyone who needs to see it under Readers in `clearance.md`, as waiting.

## Outline

Offer two or three outlines that differ in order or angle. Build them from short points that **quote Joe's answers**. Where an outline needs something he hasn't said, put a question there for him. Flag any point that touches a name in `never.md`.

Joe picks one or mixes them. Save his choice to `outline.md`, give him the full path for `draft.md`, and stop.

## Check

Work from big to small. Do **one step, then stop** so Joe can revise, and re-read `draft.md` before the next. If he asks for a single step, do only that one.

1. **Point:** it says one thing, and the opening leads there. Say in one line what you think that thing is, and compare it with his answer in the notes.
2. **Shape:** what to cut or reorder.
3. **Sentences:** where to tighten.
4. **Voice:** lines that don't sound like him. Measure against his writing style profile (the `my-writing-style` skill, if it's available) and his answers in the notes. The profile is only a yardstick here: ignore its instructions to draft or edit.
5. **Mechanics:** list typos, broken links, and any missing title, date, summary or alt text.
6. **Names and people:** last, on the final text. This is the first part of [Clear](#clear).

Quote the line each point is about. When a step finds nothing, say so and offer the next.

## Clear

Clear only when Joe is here to answer. The answers have to be his own, given in this session about this text.

If there's a `cleared.md`, diff `draft.md` against it and ask only about what changed. If the change affects no name, person or claim, show it and ask for a single yes. If it touches a part about someone under Readers, ask whether they need to see it again.

1. **Names and people.** List every proper noun and every identifiable person, named or not: "my first landlord" is a person. Include the title, summary, links and alt text. Leave out names in `always-fine.md`. A name in `never.md` has to come out before the piece can be cleared. Ask Joe about each of the rest, and record each answer in `clearance.md`. It counts for this piece only, unless he tells you to put the name on a list.
2. **Media.** Open every image and ask about any name, face or screen you see in it. For video, ask Joe to confirm he has watched the final cut for names, tabs and notifications. Record each file with its `shasum -a 256`: a changed file has to be cleared again.
3. **Readers.** While anyone under Readers is waiting, the piece can't be cleared. Joe contacts them himself and tells you when they're fine with it.
4. **The exact text.** Show Joe the full text, or the full diff if it was cleared before, and ask whether he clears it. On his yes, copy `draft.md` to `cleared.md`, confirm the two match with `cmp`, and add the date and what he cleared to `clearance.md`.

`clearance.md` has these sections, each added when first needed: Names and people, Media, Readers, Cleared.

## Publish

Clearing doesn't publish. When Joe asks for the piece to go into the site, check with `cmp` that `draft.md` and `cleared.md` match, check each media file against its recorded checksum, and copy them in unchanged. Pushing to `main` puts it live, so do that only when he says so.

Until the site has a prose folder and a commit check that compares it with the cleared copy, cleared text stays in the stash. Tell Joe that if he asks.
