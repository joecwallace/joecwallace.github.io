# joecwallace.com

This repo is public, and so are its issues, pull requests and pushed branches. Terms are in `GLOSSARY.md`.

## Keep it simple

The site is for reading what Joe writes. Before adding a feature, a dependency or a test, ask Joe, and prefer what the browser or Astro already does.

- `npm run dev` previews the site. `npm run dev:made-up` previews it with the made-up posts in `tests/content/`.
- `npm test` builds both of those, then runs a few checks in one browser. The checks of the site are in `tests/site.spec.mjs`.

## Joe's prose

These rules cover all prose on the site: posts, the introduction, headlines, titles and summaries. Interface labels are exempt.

- **Joe writes every word.** His prose in a file changes only by his own hand. Tell him what's wrong, down to the typos, and he fixes it.
- **Suggest in the chat.** Say what's wrong with a sentence first. Then you may offer one replacement for it, starting "Try something like...". One sentence at a time.
- **Drafts live in the private stash** until they're **Cleared**: `.private/` in the main checkout, a private repo of its own. Until then, keep their wording out of branches, commits, issues and pull requests here.
- **The site's prose and its media are in `content/prose/`**, copied unchanged from what Joe Cleared. A Git check blocks a commit that doesn't match the stash. Install it once on Joe's machine with `bash scripts/install-prose-check.sh`, and again after `scripts/prose-check.sh` changes. Never skip it with `--no-verify`: when it blocks, tell Joe the file and the reason.
- **A piece's ticket holds only its folder name**: no comments, and no details about the piece.
- **Only Joe clears text**, live in a session, and only the exact text he saw. Any later edit has to be cleared again.

To start, outline, check or clear a piece of writing, use the `site-writing` skill. It replaces `writing-shape` and `writing-beats` here, because those write the paragraphs themselves.
