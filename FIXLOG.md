# Fix log

## 2026-12-04: No button jumped twice per tap on phones

- **Symptom:** on a phone, one tap on the runaway No button moved it twice and skipped a line of its text (3 taps went past "Yara…").
- **Root cause:** a touch tap fires `pointerdown` and then `click` on the same button. Both were wired to `dodge()`.
- **Fix:** `click` only dodges when no `pointerdown` dodge happened in the last 700 ms, so it still works from a keyboard but not twice per tap.
- **Commit:** initial commit (found before first publish).
