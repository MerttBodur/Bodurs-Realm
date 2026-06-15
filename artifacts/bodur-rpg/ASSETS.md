# Bodur's Quest — Character Art Guide

The game world is a **Don't Starve Together-inspired** isometric RPG: dark painterly
cartoon, heavy black outlines, moody green atmosphere. Every character sprite must read as
part of that one world. Generate replacements for the 10 PNGs in `public/sprites/` using
these rules.

## Roster (keep these exact filenames — they are drop-in replacements)

`player.png`, `blacksmith.png`, `healer.png`, `priest.png`, `warrior.png`, `king.png`,
`spider.png`, `zombie.png`, `snake.png`, `lion.png`

## Format rules (hard requirements)

- **Transparent background.** PNG with alpha.
- **No baked-in scenery, props, ground shadows, or borders.** Just the character. (The old
  `blacksmith.png` had a forge + anvil, `king.png` had a green platform, `zombie.png` had a
  white sticker border — none of that.)
- **Canvas 512×640**, character centered horizontally.
- **Feet on a fixed baseline:** the character's feet sit at ~92% of the height (small,
  consistent bottom margin) with headroom above. This makes every sprite ground correctly
  in-engine.
- Consistent relative scale: the king/lion may be larger, but proportions stay believable.

## Style rules

- Heavy dark outline, painterly cartoon shading.
- Key light from the upper-front; soft.
- Palette anchored to the world: moody greens (`#2A4820`, `#1E3A15`), earth browns
  (`#3A2510`), warm highlight (`#F0D890`).

## Pose rules

- Neutral standing pose, ¾ view.
- Roughly symmetrical so a horizontal flip reads as "facing the other way."
- Arms visible and readable — the combat screen lunges the whole sprite, so silhouette
  matters.

## Per-character notes

- **player** — young hero, sword + light armor. Clean cutout (current one is close).
- **blacksmith** — burly, apron. NO anvil/forge/fire in the image.
- **healer / priest** — robed casters; distinct colors.
- **warrior** — armored guard.
- **king** — regal robe + crown. NO ground platform under him.
- **spider / snake / lion** — keep painterly monster style on transparent bg.
- **zombie** — NO white die-cut sticker outline; same treatment as the others.
