# 0010 Shared sentence splitter; visibility enforced in the API

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

The next writer sees only the last sentence ("fold") of the previous contribution, and the preview must show exactly that sentence before sending. All texts stay hidden until the reveal. Sentence detection has edge cases: no punctuation, ellipses, quotes, abbreviations, very long sentences.

## Decision

- **One deterministic sentence splitter** in `packages/domain`, used by the web app for the preview and by the server on submit. It is rule-based (terminal punctuation followed by space or end, closing quotes, common German and English abbreviations, `…`) rather than `Intl.Segmenter`, whose results can differ between browser and Node ICU versions.
- Edge cases: without sentence punctuation, the whole contribution is the fold; a fold longer than 280 characters is shortened to its last 280 characters starting at a word boundary, prefixed with "…".
- The **fold is stored** with the contribution at submit time (`fold_sentence`). The client sends the fold it showed; the server recomputes and rejects a mismatch, so preview and reality cannot diverge.
- **Visibility rules in one module** of the server:
  - Before the reveal: a member sees story metadata (starter, number of contributions, who is writing or paused), never bodies. The holder of a reservation sees the fold of the last contribution. Authors see their own contributions and drafts.
  - After the reveal: members of the group see all stories of that round with authors.
  - Share links: a revealed story can be shared via an unguessable token, readable without login.
- Integration tests check every endpoint against these rules.

## Consequences

- A malicious client cannot read texts early; everything is decided on the server.
- The splitter is versioned with the domain package; changes need tests for both languages.
