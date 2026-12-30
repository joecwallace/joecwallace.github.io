---
name: site-writing
description: Joe's own prose for joecwallace.com, from Thought to published. Use when Joe wants to save a thought for later, start or continue a post or the introduction (by name or ticket number), make a ticket for one, have a draft checked, or get text cleared or published.
argument-hint: "[thought | piece | ticket number]"
---

Joe writes; you ask, outline and check. The rules under "Joe's prose" in this repo's `AGENTS.md` bind every step here.

A **piece** is one post, or a short text such as the introduction. This skill is public, so it holds general rules only: anything learned from a real piece goes in the stash.

## Find the stash

```sh
STASH="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")/.private"
```

This gives the same folder from every worktree. If it's missing, stop and tell Joe. Read its `README.md`, which says what each file holds, who writes it, and when a piece is **cleared**. Then read `always-fine.md` and `never.md`.

In `draft.md` you may fill in the date and a video's file names (see [A post's draft](#a-posts-draft)), or save text Joe pastes in the chat, word for word.

Whenever you've changed the stash, commit just the files you changed and push. Other sessions may be using it.

## Start

A new piece gets its own folder in `$STASH/pieces/`, named with a short slug. A piece is a **Thought** until Joe has answered a question: its `notes.md` has no `## Answers`, and it has no `outline.md` or `draft.md`. A `clearance.md` alone leaves it a Thought.

Take the first that fits what Joe gave you:

- words he asks you to save, whatever they mention: [save a thought](#save-a-thought)
- a bare ticket number: [find its piece](#from-a-ticket)
- a request to make a ticket: [create it](#create-a-ticket)
- a request to start, continue, check, clear or publish a piece, or just its folder name: continue below
- nothing: list the folders in `$STASH/pieces/` with where each one is, marking the Thoughts, and ask which to work on, or whether to start a new one
- anything else, including words that only mention a piece, and any time you can't tell whether he's saving or starting: [save a thought](#save-a-thought)

Read everything in the piece's folder, and whatever its notes point to. Then take the first row that fits:

| Where the piece is | Do |
|---|---|
| cleared | say so, and offer to [publish](#publish) it |
| has a `cleared.md`, but isn't cleared | [Clear](#clear) what changed |
| has a `draft.md` | [Check](#check) from the first step not yet recorded in `notes.md`, then [Clear](#clear) |
| has an `outline.md` | show the outline, give Joe the full path for `draft.md`, and stop: the next move is his |
| none of these | [Ask](#ask), then [Outline](#outline) |

## Save a thought

Ask nothing. For each thought, make a new folder and save Joe's words, exactly as he gave them, under `## Thought` in its `notes.md`.

Reply with each folder name, any existing piece that looks similar, and how to start one: `/site-writing <folder>`.

## From a ticket

```sh
gh issue view <number> --json title,labels
```

The piece is the folder whose name is the ticket's title. If the ticket has the `writing` label and that folder exists, continue it as [Start](#start) does a named piece: read its folder, then use the table. Otherwise answer in the chat and stop, leaving the ticket as it is:

- no `writing` label: say this isn't a writing ticket
- no such folder: show the folder names closest to the title, and offer to start a new piece under the ticket's title

## Create a ticket

Only when Joe asks. GitHub keeps old titles visible, so show him the exact folder name and wait for his yes. If the name gives too much away, rename the folder and ask again.

```sh
gh issue create --title "<folder>" --label writing --body ""
```

## Ask

Ask one question at a time and wait. Save each answer under `## Answers` in `notes.md`, **word for word**, before asking the next. Skip a question the notes already answer in Joe's words. With each question, suggest he dictates the answer: speech sounds more like him.

For a post, when an answer is general, ask for the specific moment behind it:

1. What should the reader believe about you by the end?
2. What happened? Start with one specific moment.
3. What did you do that someone else might not have?
4. How did it turn out, and what did it cost or teach you?
5. What can't be said, and who needs to see it before it's published?

For a short piece such as the introduction, take each answer as it stands. Question 3 is where the wording gets specific: if that answer reads like a résumé, ask once how he'd say it to a friend.

1. Who's reading?
2. What's the one thing they should remember?
3. How would you say what you do, out loud, to someone you just met?
4. What should they do next?
5. What can't be said?

Record anyone who needs to see it under Readers in `clearance.md`, as waiting.

Asking is done when every question on the list has an answer in `notes.md` in Joe's words.

## Outline

Offer two or three outlines that differ in order or angle. Build them from short points that **quote Joe's answers**. Where an outline needs something he hasn't said, put a question there for him. Flag any point that touches a name in `never.md`.

Joe picks one or mixes them. Save his choice to `outline.md`, give him the full path for `draft.md`, and stop.

## A post's draft

Publishing copies `draft.md` unchanged, so it has to be in the form the build reads (`src/content.config.ts`):

```yaml
---
title: ...
date: YYYY-MM-DD        # today or earlier
summary: ...
video:                  # only for a post with a video
  file: <post-name>/demo.mp4          # under 50 MiB
  still: <post-name>/still.jpg        # shown until play: .jpg, .jpeg, .png or .webp
  captions: <post-name>/captions.vtt  # WebVTT
---
```

The build doesn't check these, so check them here: the date is a real one and not in the future, the video is under 50 MiB, and the captions are WebVTT. It turns an impossible date such as `2026-02-30` into another day without saying so.

Video files and images are all written as `<post-name>/<file>`, where `<post-name>` is the piece's folder: `![alt text](<post-name>/diagram.png)` shows `media/diagram.png`. The path starts from `content/prose/posts/<post-name>.md`, where the text will be.

## Check

Work from big to small. Do **one step, then stop** so Joe can revise. When he's done with a step, record it and the date under "Checks" in `notes.md`, and re-read `draft.md` before the next. If he asks for a single step, do only that one.

1. **Point:** it says one thing, and the opening leads there. Say in one line what you think that thing is, and compare it with his answer in the notes, if there is one.
2. **Shape:** what to cut or reorder.
3. **Sentences:** where to tighten.
4. **Voice:** lines that don't sound like him. Measure against his writing style profile (the `my-writing-style` skill, if it's available) and his answers in the notes. The profile is only a yardstick here: ignore its instructions to draft or edit.
5. **Mechanics:** list typos, broken links, any missing title, date, summary or alt text, and, for a post, anything that differs from [A post's draft](#a-posts-draft).

Quote the line each point is about. Steps 3 to 5 are done when every line of the draft has been looked at, title and summary included. When a step finds nothing, say so and offer the next.

Names and people come last, on the final text, in [Clear](#clear).

## Clear

Clear only when Joe is here to answer. The answers have to be his own, given in this session about this text.

For a post, first hold `draft.md` to [A post's draft](#a-posts-draft). Every image link and video field has to match before anything is cleared: tell Joe what to fix.

A video's captions and still image are cleared along with the text.

If there's a `cleared.md`, diff `draft.md` against it, compare each media file with its recorded checksum, and ask only about what changed. If the change affects no name, person or claim, show it and ask for a single yes. If it touches a part about someone under Readers, ask whether they need to see it again.

1. **Names and people.** List every proper noun and every identifiable person, named or not: "my first landlord" is a person. Include the title, summary, links, alt text, the caption text and any words in an image, the still included. Leave out names in `always-fine.md`. A name in `never.md` has to come out before the piece can be cleared. Ask Joe about each of the rest. This is done when every one has his answer in `clearance.md`.
2. **Media.** Open every image, a video's still included, and ask about any name, face or screen you see in it. Read the captions file. For video, ask Joe to confirm he has watched the final cut for names, tabs and notifications. Record each file in a table row under Media, with `media/<file>` and its `shasum -a 256`, which the commit check reads: a changed file has to be cleared again.
3. **Readers.** While anyone under Readers is waiting, the piece can't be cleared. Joe contacts them himself and tells you when they're fine with it. The line for someone still waiting says `waiting`: take the word out once they're fine, as the commit check looks for it.
4. **The exact text.** Show Joe the full text, or the full diff if it was cleared before. For a video, also show the full caption text and give him the still's full path, unless both match the checksums he last cleared them at. Ask whether he clears all of it. On his yes, copy `draft.md` to `cleared.md`, confirm the two match with `cmp`, and add the date and what he cleared to `clearance.md`.

`clearance.md` has these sections, each added when first needed: Names and people, Media, Readers, Cleared.

## Publish

Clearing doesn't publish. The site's prose folder is `content/prose/`, and a commit check compares everything in it with the stash (`scripts/prose-check.sh`). When Joe asks for the piece to go into the site:

1. Check that the check is installed: `grep 'prose check' "$(git rev-parse --git-common-dir)/hooks/pre-commit"`. If it isn't, or the site has no prose folder, stop and tell Joe: the piece stays in the stash.
2. Check that the piece is still cleared, then copy the text and media in unchanged, and commit:

   | In the piece's folder | For a post | For the introduction |
   |---|---|---|
   | `cleared.md` | `content/prose/posts/<folder>.md` | `content/prose/introduction.md` |
   | `media/<file>` | `content/prose/posts/<folder>/<file>` | `content/prose/introduction/<file>` |

3. Push to `main` only when Joe says so. That puts it live.
