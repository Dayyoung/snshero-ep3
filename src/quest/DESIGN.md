# BrowserQuest (`/quest.html`) Design Guide

> 현재 `/game` UI의 시각 규격과 화면별 적용 기준은 [Quest UI Design](../../docs/Design.md)을 우선합니다. 아래 내용은 BrowserQuest 기반 레거시 디자인 및 구현 참고용입니다.

This document defines the permanent visual design system for `/quest.html`, faithfully derived from the original Mozilla BrowserQuest client UI (`wood.png`, parchment scrolls, notched parchment popups, carved stone HUD, and beveled pixel-RPG buttons) while enforcing mobile-first (`360px~430px`, `100dvh`) usability.

All future `/quest.html` screens, modals, HUD elements, and toasts **must** use the CSS classes and tokens defined here and in [quest.css](quest.css). Illustrated UI assets and in-world art follow the [SNSHero illustration guide](디자인가이드.md).

---

## 1. Core Palette & Materials

| Role | Token / Value | Usage |
| :--- | :--- | :--- |
| **Wood Plank Backdrop** | `/quest-assets/img/1/wood.png` (`#4b2e19` base) | Title screen & loading backdrop (`.bq-wood-bg`) |
| **Parchment Base** | `#ddd7c2` + subtle paper grain | Scrolls, popups, and choice sheets |
| **Parchment Highlight / Roll** | `#eee9d7` / `#c9c1a6` | Rolled left/right scroll cylinders |
| **Parchment Recessed Row** | `#cec7b0` (border `#b4ac94`) | Achievement rows, selectable choice cards, stat wells |
| **Parchment Active / Selected** | `#e7dfc3` (border `#a87922`) | Recommended AUTO pick or hovered choice card |
| **Pixel Ink** | `#231f1a` | Primary readable text on parchment |
| **Pixel Outline** | `#231e19` (`2px` border / `1.5px` text-shadow) | All pixel-RPG strokes, borders, and containers |
| **Gold Pixel Heading** | `#f5d042` with `#231e19` stroke | Unlocked achievement titles, modal headings, logo |
| **White Pixel Counter** | `#ffffff` with `#231e19` stroke | Locked titles, `Completed X / 20`, numeric HUD counters |
| **Crimson CTA / Close** | `#d63638` (`#f26464` top, `#8a1c1e` bottom) | `PLAY` button, circular `✕` close button, HP bar fill |
| **Gold Crest Accent** | `#e8b931` (`#9c7316` shadow) | Decorative crest framing the Title `PLAY` button |
| **Carved Stone HUD** | `#4b4a48` (`#7b7975` top, `#232220` bottom) | In-game HUD bar, stone slots (`#333230`), utility buttons |
| **Emerald AUTO Accent** | `#1f8a5b` (`#4ade80` glow) | Active `AUTO` button & 3.0s AUTO countdown bar |

---

## 2. Standardized Container Templates

Every modal or screen **must** pick one of these two parchment templates (never dark-slate translucent panels):

1. **Rolled Parchment Scroll (`.bq-scroll-modal`)**
   - Used for: **Title / Character Card**, **World Map**, **What is BrowserQuest? / Credits & License**.
   - Features 3D pixel-art rolled scroll cylinders on the left and right edges (`.bq-scroll-cylinder`, sized down cleanly on `< 430px` mobile so zero horizontal overflow occurs).
   - Optional top-right crimson bookmark ribbon tab (`.bq-ribbon-tab`) on the Title scroll.
   - Optional subtle decorative flourishes around centered scroll headings (`.bq-scroll-title`).

2. **Notched Parchment Sheet (`.bq-parchment-sheet`)**
   - Used for: **Achievements**, **Choice Popup (Combat Blessings / Loot / NPC)**, **Death / Revive**, **Boss Victory**.
   - Features `#ddd7c2` speckled parchment with `2px solid #231e19` border, recessed `.bq-row` cards, and a top-right circular crimson `✕` close button (`.bq-close-btn`, `44×44px`).

---

## 3. Typography & Pixel Stroke Rules

- **Logo (`.bq-logo-text`)**: Bold display lettering in warm gold gradient (`#fff29a → #f5c933 → #d99714`) with crisp `#231e19` multi-directional outline.
- **Gold-Stroked Titles (`.bq-text-gold`)**: `#f5d042` fill with `1.4px` `#231e19` crisp pixel stroke — used for unlocked achievements, choice card titles, and banner titles.
- **White-Stroked Titles (`.bq-text-white`)**: `#ffffff` fill with `1.4px` `#231e19` crisp pixel stroke — used for locked achievement titles and counters (`Completed 4 / 20`).
- **Body Text on Parchment**: `#231f1a` (no dark-mode white text on parchment). Links use `#2563eb` with underline.

---

## 4. HUD & Mobile Constraints (Non-Negotiable)

- **Carved Stone HUD (`.bq-stone-hud`)**: Top bar uses carved stone bevels, heart + crimson beveled `.bq-hp-bar`, recessed `.bq-stone-slot` weapon/armor icon boxes, and `.bq-btn-stone` / `.bq-btn-emerald` action buttons.
- **Touch Target Minimum**: Every interactive `<button>` must have a bounding box of at least `44px × 44px`.
- **Zero Overflow**: On `360px`–`430px` mobile portrait (`100dvh`), `scrollWidth <= innerWidth` and modals must stay within `max-h-[86dvh] overflow-y-auto`.
- **Bilingual (`ko`/`en`) Parity**: No hardcoded Korean strings when `lang === 'en'`.
