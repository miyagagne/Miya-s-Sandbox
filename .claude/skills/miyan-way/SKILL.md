---
name: miyan-way
description: The Miyan way (also called the Miyan style), Miya's signature whimsical, magical, video-game-quality visual style. Use whenever the user asks for graphics, a website, a page, a design, an illustration, an animation, a scene or an interface "in the Miyan way", "in the Miyan style", "Miya's style", or wants something whimsical, magical, enchanted or fairy-like with game polish.
---

# The Miyan way (the Miyan style)

A house style for making graphics feel enchanted, alive and game-like, while the words stay plain and personal. Reference implementation: `index.html` in this repo (the fairy-forest portfolio). Read it when building something new and reuse its pieces.

## Principles
1. **A world, not a backdrop.** A full scene on a fixed `<canvas>` behind everything (default: a night fairy forest) with depth: 3 to 4 parallax layers, fog between them, a moon, aurora ribbons, light shafts.
2. **The front page is the scene.** No scrolling landing page. The first screen is one full-viewport illustration; the navigation lives inside it as objects.
3. **Objects are part of the landscape.** Each section is an illustrated object standing in the scene (grove of trees, mushrooms, fairy house, mailbox, koi fish in a river), with a tiny uppercase label and a thin tick line above it, like a game hotspot. Objects sit on a grassy bank with contact shadows. A bottom dock with icons repeats the navigation.
4. **Everything glows and breathes.** Additive blending for glow sprites; layered SVG with gradients, rim light, highlights and shadows; idle loops (trees sway, mushrooms pulse, chimney smoke, flickering windows, fish tail wag, ripples, moths orbiting, drifting waves, twinkles).
5. **The cursor is a character.** A fairy with flapping wings follows the pointer, flies to whatever you hover, leaves a sparkle trail, bursts on click. Fireflies can be caught for stardust, with a counter and achievement toasts.
6. **Travel, don't navigate.** Clicking an object zooms the scene into it with a colored light bloom, then reveals the section. Each section opens with an animated banner of the same object, enlarged, with themed particles (leaves, bubbles, spores, sparkles, floating envelopes), then content rises in one piece at a time.
7. **Plain words.** Whimsy lives in the visuals. Headings and nav use normal names (Home, About, Projects, Resume, Media, Contact). Copy is short, first person, in the person's own voice. Never invent facts, handles or numbers.
8. **Gadgets for real things.** Show social profiles in a floating 3D phone mockup that tilts in and floats, with a platform-themed profile screen (grid, video list, subscribe or follow). Links only appear when a real handle is configured.

## Palette (tokens)
night `#070b1a`, moss glow `#7ef2c9`, fairy pink `#ff9be6`, gold `#ffd98a`, violet `#9a86ff`, ink `#e9f6f2`. Sky: `#04061a`, `#0b1238`, `#10304e`, `#0d4048`. Water: `#2f8fbd` to `#0a2540`. Glow colors cycle mint, gold, pink, violet, pale blue.

## Type
Cinzel Decorative for the name and big headings, Cinzel (wide letter-spacing, small caps feel) for labels and UI, Cormorant Garamond for body text. Hero name has a white-to-mint-to-pink gradient fill with a soft double glow.

## Components
- **Panel:** translucent navy, `backdrop-filter: blur`, 1px gradient border (mint to pink), large radius, deep shadow, subtle hover tilt and glare.
- **Dock:** floating pill at the bottom, icon plus label, active tab in violet.
- **Buttons:** pill, small caps, mint outline that fills and glows; one gold-to-pink primary.
- **Timeline, skills, honors:** glowing vertical line with orb nodes, star nodes, gold star badges.

## Craft rules
- Canvas: cap DPR at 2, render far layers at scale 1, precompute layers and glow sprites offscreen, seeded RNG.
- SVG clones in other views must rewrite gradient ids (and `url(#id)` references), because gradients inside `display:none` ancestors do not render.
- Use `animation-fill-mode: backwards` (not `both`) for entrance animations so they do not lock `transform` and break hover or tilt.
- `[hidden]{display:none!important}` so hidden attributes beat component display rules.
- Everything readable is visible at rest; entrance animations always finish.
- Respect `prefers-reduced-motion` (static frame, no loops, no tilt, instant navigation).
- Keep contrast high by putting copy on panels, never directly on the busy scene.
- Test in a headless browser: console errors, desktop and phone width, one click-through of the travel transition.
