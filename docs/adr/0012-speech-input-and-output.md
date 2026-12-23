# 0012 On-device dictation and read-aloud

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

Input by keyboard or dictation; reading stories aloud at the reveal. AI is allowed only for speech recognition. No AI writes or suggests.

## Decision

- **Dictation:** the OS keyboard dictation works in any text field without code; the editor points to it ("dictate with your keyboard's microphone"). *Revised 2026-12-23:* the app's own "Dictate" button (Web Speech API `SpeechRecognition`) was removed. Keyboard dictation is usually better, works everywhere, and does not send audio to a browser vendor's cloud the way Chrome's `SpeechRecognition` does.
- **Read-aloud:** `speechSynthesis`; contributions are read one after another, highlighted as they are read. *Revised 2026-12-23:* the first voice for a language is often the worst (a "compact" voice on Apple devices), so voices are ranked (premium, enhanced, natural and Google voices first, Apple's novelty voices last) and people can choose a voice per language on their device in the settings (stored in localStorage).
- No server-side speech processing in the pilot.

## Consequences

- No audio passes through our server, and no audio goes to a browser vendor because of the app.
- Voice quality depends on the device: much better in desktop Chrome, still poor on iPhones.
- *Evaluated 2026-12-23 and rejected:* self-hosted neural voices (Piper "thorsten", Chatterbox Multilingual) were not good enough. Of the cloud services only ElevenLabs was acceptable, but it would send story texts to the US (EU-only processing needs the Enterprise plan) and cost about $5–15 a month. Decision: keep read-aloud on the device for now.
