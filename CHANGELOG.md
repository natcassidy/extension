# Changelog

## 0.1.0: Stage 1, the core loop (Nov 29, 2026)

What you get when you open a new tab:

- **A card is already face up.** The new tab now shows Pip's perch and one
  learning card. Click an answer, or press 1, 2 or 3 once the page has focus.
  Enter moves on, Escape skips.
- **The first card of a session is always easy**, and each right answer nudges
  the next card one step harder. A miss eases it back one step. A session ends
  after 30 minutes away, and the next one starts easy again.
- **48 starter cards**: AWS (13, tagged by exam domain), SQL (9), Java "what
  does this print?" (9), maths (9) and French vocabulary (8, with a "hear it"
  button that uses your browser's French voice). Every card has a short
  explanation and a source link. No card repeats within a session.
- **Feedback on every answer**: the right answer lights up green, a burst of
  pixels flies off it, XP ticks up in the header, and the egg wobbles.
  Optional chiptune blips (sound is off until you turn it on in the header).
- **The egg.** Pip is still an egg in this stage. It cracks a little more with
  each of your first five cards and waits there; hatching comes in Stage 2.
  Food you earn goes into the pantry under the egg, one per right answer.
- **Search box.** Type a search to use your default search engine, or a web
  address to go straight there.
- **Settings** (header button or the extension's Options): the priority dial
  (main, steady or treat for each skill; AWS starts as main), sound on or off,
  and "Export JSON" to download everything Pip has recorded.
- **Private.** Everything is stored on your device (IndexedDB and Chrome's local
  storage). Nothing is sent anywhere.

Known limits:

- Chrome puts the cursor in the address bar when a new tab opens, so the 1/2/3
  keys work after your first click on the page. Clicking an answer always works.
- No import yet (planned with backups in Stage 5).
