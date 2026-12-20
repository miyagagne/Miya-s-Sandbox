---
name: miyan-way
description: The Miyan way, Miya's signature whimsical, magical visual style. Use whenever the user asks for graphics, a website, a page, a design, an illustration or a game-like interface in "the Miyan way", or wants something whimsical, magical, enchanted or fairy-like with video-game polish.
---

# The Miyan way

A house style for making graphics feel enchanted, alive and game-like, while the words stay plain and personal. Reference implementation: `index.html` in this repo (the fairy-forest portfolio).

## Principles
1. **A world, not a backdrop.** Build a full scene (default: a night fairy forest) on a fixed `<canvas>` behind the content. It has depth: 3 to 4 parallax layers, fog between them, and a camera that "descends" as the page scrolls.
2. **Everything glows.** Use additive blending (`globalCompositeOperation = "lighter"`) with pre-rendered radial glow sprites for fireflies, stars, lanterns, mushrooms, the moon, the cursor fairy.
3. **Life in every frame.** Drifting spores, twinkling stars, aurora ribbons, light shafts, occasional shooting stars. Motion is slow and soft; nothing snaps.
4. **The cursor is a character.** A fairy with flapping wings follows the pointer (and wanders on its own when idle), leaving a sparkle trail. Clicks burst into sparkles.
5. **Light game mechanics.** A HUD bar with an XP progress bar tied to scroll, a collectible counter (stardust from catching fireflies), toast achievements, glassy "panel" cards with gradient borders and a subtle tilt and glare on hover.
6. **Plain words.** Whimsy lives in the visuals. Headings and nav use normal names (About me, Experience, Skills, Honors and awards, Contact). Never invent facts; write from what the person gave you.

## Palette (tokens)
- night `#070b1a`, moss glow `#7ef2c9`, fairy pink `#ff9be6`, gold `#ffd98a`, violet `#9a86ff`, ink `#e9f6f2`
- Sky gradient from `#04061a` through `#0b1238` and `#10304e` to `#0d4048`; nebula washes in violet, teal and pink.
- Glow colors cycle through mint, gold, pink, violet and pale blue.

## Type
- Display: Cinzel Decorative (names, big headings). Headings and labels: Cinzel with wide letter-spacing. Body: Cormorant Garamond at about 1.3rem.
- Hero name uses a white to mint to pink gradient fill with a soft double drop-shadow glow.

## Components
- **Panel:** translucent navy fill, `backdrop-filter: blur`, 1px gradient border (mint to pink), large radius, deep shadow.
- **Buttons:** pill, small caps, mint outline that fills and glows on hover; one gold-to-pink gradient primary.
- **Timeline:** glowing vertical line (violet to mint to gold) with colored orb nodes per category.
- **Skills:** vertical dashed line with four-point star nodes that turn gold on hover.
- **Honors:** gold star badges with a glow.

## Craft rules
- Canvas: cap DPR at 2, render far layers at scale 1, precompute layers and sprites offscreen, use a seeded RNG so the scene is stable.
- Everything readable is visible at rest; reveal animations never hide content.
- Respect `prefers-reduced-motion` (draw a static frame, skip loops and tilt).
- Keep text contrast high over the busy background by putting copy on panels.
- Test in a headless browser once and check the console for errors.
