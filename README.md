# Nusa Frontera

A browser-based decision game built to test a "tipping points" mechanic: fund a
fleet of robotic boats for a fictional island nation, make four early design
trade-offs, then steer the system through pop-up decisions and a final
investor moment before your budget runs out.

Single self-contained `index.html` — no build step, no dependencies, nothing
to install. Everything (art, styling, logic) is in that one file.

## Play it locally

Just open `index.html` in a browser. Double-click it, or:

```
open index.html          # macOS
start index.html         # Windows
xdg-open index.html      # Linux
```

Designed for a mobile-width screen — resize your browser window narrow, or
open it on your phone, for the intended layout.

## Publish it with GitHub Pages

1. Push this repo to GitHub.
2. In the repo's **Settings → Pages**, set the source to the `main` branch
   (root folder), and save.
3. GitHub gives you a URL like `https://<username>.github.io/<repo-name>/`
   within a minute or two — that's the shareable link (and what a QR code
   should point at).

No further configuration needed — `index.html` at the repo root is exactly
what Pages expects.

## What this is (and isn't) testing

This build is for testing the **mechanic and the copy**, not for judging the
final visual polish. A few things worth knowing before you play or share it:

- **First-pass numbers.** Costs, tracker thresholds, and drift rates are
  tuned to make a well-played "correct" combination of choices tip
  narrowly, and a poorly-matched combination fail clearly — but they
  haven't been through a proper balancing pass yet.
- **Deterministic.** The same choices, in the same order, always produce the
  same outcome. There's no randomness — every pop-up option does exactly
  what its description says, every time.
- **The ending explains itself.** Whether you tip or don't, the end screen
  names the weakest tracker and why it mattered — worth reading even on a
  loss.

## Giving feedback

Useful things to note while playing:
- Any copy that reads oddly, is unclear, or doesn't match what actually
  happened on screen
- A combination of choices that feels like it should have worked but didn't
  (or vice versa)
- Anything confusing about *why* a given ending happened
- Pacing — does the time between decisions feel right, too slow, too fast

