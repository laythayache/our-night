# Fix log

## 2026-12-04: After a room wipe, an open phone skipped reveals

- **Symptom:** in Mind sync, the first person to lock in a word never saw the "In sync!" reveal. Their screen said "Both words are in" and nothing more.
- **Root cause:** games remember which round they already revealed (`lastRevealKey`, `ttRevealed`, `drawRevealed`). A wipe restarts the round numbers, so a phone that was open during the wipe thought round 1 had already been shown.
- **Fix:** a phone that receives a wipe reloads itself, and the phone that starts a wipe with `?reset=1` navigates to a fresh load. Everything local is forgotten.
- **Commit:** see git log, "Reload on room wipe".

## 2026-12-04: The "That one" tap could answer the final question

- **Symptom:** in the two-phone test, the No button had already jumped once before Yara touched it.
- **Root cause:** her tap on "That one" switches the view instantly, and the rest of that same tap landed on whatever now sat under her finger. That was No, but it could have been Yes, which would answer the question for her.
- **Fix:** Yes and No ignore all input for 600 ms after the ask view appears, including when she arrives from the program.
- **Commit:** the shared-room publish (see git log).

## 2026-12-04: The page got wider than the phone on the wheel screen

- **Symptom:** the floating hearts button sat partly off-screen. The page measured 409 px wide on a 375 px phone.
- **Root cause:** the rotated wheel's square box sticks out past the screen edge at most angles, which widens the page.
- **Fix:** the disc sits inside a round `.wheel-clip` frame with `overflow: hidden`. A test now asserts the page is exactly 375 px wide after a spin.
- **Commit:** the shared-room publish (see git log).

## 2026-12-04: No button jumped twice per tap on phones

- **Symptom:** on a phone, one tap on the runaway No button moved it twice and skipped a line of its text (3 taps went past "Yara…").
- **Root cause:** a touch tap fires `pointerdown` and then `click` on the same button. Both were wired to `dodge()`.
- **Fix:** `click` only dodges when no `pointerdown` dodge happened in the last 700 ms, so it still works from a keyboard but not twice per tap.
- **Commit:** initial commit (found before first publish).
