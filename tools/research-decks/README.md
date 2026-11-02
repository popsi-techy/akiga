# Research decks

Generators for the UX research decks shown in the console under **UX Research** (apps switcher).
Each script writes one self-contained HTML file into `apps/design-system/public/research/`, which
the console page frames — so rebuilding a deck updates the console on reload.

| Deck | Generator | Output |
|---|---|---|
| Identities | `identities.py` | `public/research/identities-navigation.html` |
| Applications | `applications.py` | `public/research/applications-flow.html` |

```bash
python tools/research-decks/identities.py
python tools/research-decks/applications.py
```

- **Edit the generator, never the HTML.** The HTML is rebuilt from scratch every run.
- `deck.css` and `deck.js` are shared by both decks (styles, slide navigation, scale-to-fit).
- `iso_art.py` holds the isometric chapter illustrations.
- `images/*.json` hold the screenshots as base64, with their numbered pins. Personal data is
  already blurred in them; keep it that way when adding a shot.
