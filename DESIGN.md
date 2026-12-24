---
name: Ratevo
description: Converts between 161 currencies and says, in plain words, where today's rate stands.
colors:
  measured: "#2b4ed8"
  measured-deep: "#1c39a8"
  measured-soft: "#e9eefc"
  measured-line: "#c8d5f8"
  ai: "#4a9eff"
  ai-deep: "#2b7fd4"
  ai-soft: "#e4f1ff"
  ai-line: "#b3d7fb"
  evidence: "#0b7a68"
  evidence-soft: "#e2f4f0"
  evidence-line: "#bfe4dc"
  possible: "#8f5605"
  possible-soft: "#fdf1dd"
  possible-line: "#f2ddb4"
  direction-up: "#0f7a53"
  direction-down: "#b3263f"
  ink: "#0f172a"
  ink-strong: "#1e293b"
  text-body: "#334155"
  text-secondary: "#475569"
  text-muted: "#64748b"
  control-line: "#cbd5e1"
  hairline: "#e2e8f0"
  well: "#f1f5f9"
  ground: "#f8fafc"
  surface: "#ffffff"
typography:
  display:
    fontFamily: "Funnel Display, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(2.75rem, 6.4vw, 5.4rem)"
    fontWeight: 700
    lineHeight: 0.98
    letterSpacing: "-0.038em"
  headline:
    fontFamily: "Funnel Display, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(1.9rem, 3.6vw, 3rem)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Funnel Display, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(1.5rem, 2.6vw, 2.1rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  title-card:
    fontFamily: "Funnel Display, system-ui, -apple-system, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  figure:
    fontFamily: "Funnel Display, system-ui, -apple-system, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "\"tnum\" 1"
  body-lead:
    fontFamily: "Funnel Display, system-ui, -apple-system, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.625
  body:
    fontFamily: "Funnel Display, system-ui, -apple-system, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.625
  body-small:
    fontFamily: "Funnel Display, system-ui, -apple-system, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Funnel Display, system-ui, -apple-system, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "0.08em"
rounded:
  flag: "2px"
  sm: "8px"
  control: "14px"
  tile: "16px"
  card: "20px"
  full: "9999px"
spacing:
  tile: "16px"
  card: "20px"
  card-wide: "28px"
  gutter: "16px"
  gutter-lg: "32px"
  section: "80px"
  section-lg: "112px"
components:
  button-primary:
    backgroundColor: "{colors.measured}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.full}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.measured-deep}"
  button-quiet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-strong}"
    rounded: "{rounded.full}"
    padding: "0 24px"
    height: "48px"
  button-quiet-hover:
    backgroundColor: "{colors.ground}"
  button-dark:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.full}"
    padding: "0 16px"
    height: "40px"
  nav-link:
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
  nav-link-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
  select:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "12px 36px 12px 44px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "{spacing.card}"
  tile:
    backgroundColor: "{colors.ground}"
    rounded: "{rounded.tile}"
    padding: "{spacing.tile}"
  score-chip:
    backgroundColor: "{colors.measured-soft}"
    textColor: "{colors.measured-deep}"
    rounded: "{rounded.full}"
    padding: "0 12px"
    height: "36px"
  example-tag:
    backgroundColor: "{colors.possible-soft}"
    textColor: "{colors.possible}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  pair-row-selected:
    backgroundColor: "{colors.measured-soft}"
    rounded: "{rounded.tile}"
    padding: "12px"
---

# Design System: Ratevo

## Overview

**Creative North Star: "The Measured Ledger"**

Ratevo is a calm, light ledger of figures that the product worked out itself, with explanation laid over them in a lighter hand. The whole system turns on one idea, enforced in colour: every statement belongs to a register, and a reader can always tell a figure Ratevo measured from a sentence an AI wrote, from a source it cites, from something that is only possible. Measured blue carries authority; the airy AI blue carries interpretation; amber marks what is unconfirmed or illustrative; green and red only ever mean a currency rose or fell.

The world is a cool slate ground with white cards resting on it under soft, diffuse shadows. One typeface, Funnel Display, does everything; hierarchy comes from scale, weight and tight tracking at the top of the ramp, and from tabular figures everywhere a number appears. Density is moderate: generous in the marketing sections (80 to 112px between sections), compact and data-dense inside product cards (13px detail text, 16px tiles). Gaps in the data are drawn, never hidden: a missing day is a dashed outline, a missing figure is an em dash with its reason attached.

Motion is short and physical. Every control answers the touch-down with a small scale, figures settle into place with a brief rise out of blur, and every animation has a reduced-motion path that keeps the state change and drops the travel.

**Key Characteristics:**
- Four colour registers (measured, AI, evidence, possible) plus a direction pair, never mixed in meaning.
- Slate-50 ground, white cards, two soft shadows, translucency only for floating sheets.
- One face (Funnel Display) from 11px labels to an 86px display line.
- Tabular figures for every number; currency codes never wrap away from their figure.
- Pill-shaped controls, 14 to 20px rounded containers.
- Press feedback on every control; reduced motion honoured everywhere.

## Colors

A cool, mostly neutral palette in which colour is reserved for meaning: each hue names a kind of statement.

### Primary
- **Ledger Blue** (measured): every figure Ratevo calculated: range markers, score bars and gauge, the measured dot, emphasised figures in prose, the primary button fill. The product's authoritative voice.
- **Ink Blue** (measured-deep): pressed and hovered primary fills, text on measured-soft chips, and the one full-bleed band that explains the method on the landing page.
- **Ledger Wash** (measured-soft) and **Ledger Rule** (measured-line): the selected pair row, the score chip, the end of the range-track gradient, quiet text on the deep band.

### Secondary
- **Explanation Blue** (ai, with ai-deep, ai-soft, ai-line): anything a language model wrote. The AI summary sits in an ai-soft block bordered in ai-line, introduced by an ai dot; words in this family use ai-ink (#1d4ed8), because ai and ai-deep are too pale to read at text size; the AI insight card's light wash and shimmer use the same family. Also the text-selection highlight.

### Tertiary
- **Source Teal** (evidence family): reserved for statements attributed to an external, citable source. Defined and wired into the register pill; not yet used on shipped surfaces.
- **Caveat Amber** (possible family): plausible but unconfirmed, illustrative, or planned. The Example tag on sample figures, the Planned tag, the unusual-day card, the "not ready yet" score state, extreme-move warnings.
- **Rising Green** (direction-up) and **Falling Red** (direction-down): a currency rose or fell. Day bars, sparklines, signed changes, ranking bars, the "rates are current" dot.

### Neutral
- **Ink** (ink): headings, figures, the dark nav pill and dark buttons, the closing panel.
- **Strong Ink** (ink-strong), **Body Slate** (text-body), **Secondary Slate** (text-secondary): body and supporting copy; secondary slate is the default paragraph colour on light grounds.
- **Muted Slate** (text-muted): field labels, chevrons, small meta. The lightest text colour allowed on white.
- **Control Line** (control-line): borders of selects, quiet buttons and dashed save buttons.
- **Hairline** (hairline): card borders, dividers, empty gauge arc.
- **Well** (well): track backgrounds of bars and skeleton fills.
- **Ground** (ground): the page background and tile fills.
- **Surface** (surface): cards, panels, the alternating white sections on the landing page.

### Named Rules
**The Four Registers Rule.** Measured, AI, evidence and possible must never be mistakable for one another. Measured and AI are both blue on purpose and are told apart by value (dark versus light), weight and fill, never by adding a second hue.

**The Arrow-and-Words Rule.** Direction green and red never carry meaning alone: every rise or fall also has an arrow, a sign, or a sentence saying which currency gained.

**The Meaning-Only Colour Rule.** Colour outside the neutrals always means a register or a direction. Decorative colour has no place in the system.

## Typography

**Display Font:** Funnel Display (with system-ui, -apple-system, sans-serif)
**Body Font:** Funnel Display (same stack)

**Character:** A single contemporary grotesque with a slightly squared, engineered feel, run very tight and heavy at display sizes and plain at reading sizes. One face keeps the ledger calm; scale contrast does the rest.

### Hierarchy
- **Display** (700, clamp 2.75rem to 5.4rem, 0.98): the one hero line of a marketing page. Balanced wrapping.
- **Headline** (700, clamp 1.9rem to 3rem, 1.05): marketing section headings, 18 to 20ch wide.
- **Title** (700, clamp 1.5rem to 2.1rem, 1.1): question-level headings inside a section.
- **Card Title** (700, 20px, tight tracking): headings of product cards ("The full picture"). Smaller card headings run 15 to 16px semibold.
- **Figure** (700, 30px phone to 34px; 40px in marketing showcases, line-height 1, -0.02em): the headline rate. Flanked by its "1 USD =" and unit at 15 to 16px medium in secondary slate.
- **Body Lead** (400, 17px, 1.625): marketing leads, max 60ch; hero subline steps up to 19 to 21px at 44ch.
- **Body** (400, 14.5 to 16.5px, 1.625): product summaries and section copy, 48 to 62ch.
- **Body Small** (400, 13px): the workhorse inside cards: detail lines, meta rows, captions (12.5px).
- **Label** (700, 11px, 0.08em, uppercase, muted slate): names a measured field directly above its value ("Where today sits", "Ratevo score").

### Named Rules
**The Tabular Figure Rule.** Every number is set in tabular figures, so a changing amount never shifts sideways. A currency code is a unit and never wraps away from its figure.

**The One Face Rule.** Funnel Display carries every role. Hierarchy comes from size, weight (400, 500, 600, 700) and tracking, not from a second family.

**The Field Label Rule.** The uppercase label names a data field next to its value. It never sits above a section headline as a decorative kicker.

## Layout

Two containers: marketing content is centred at max 1200px with 16, 24 and 32px side padding at phone, sm and lg; the app runs wider, to 1600px. The landing page is a stack of full-width bands alternating between the slate ground and white, separated by hairlines, with 80px vertical padding (112px from lg). Inside a band the common shape is a two-column split from lg (text beside a product fragment, sides alternating), collapsing to one column with the fragment below.

The app's pair view is a white card split into the measured story on the left and the converter on a ground-tinted panel at 360 to 440px on the right from xl; below xl the converter stacks under a hairline. Tiles grid two-up from sm and four-up from 2xl. Saved pairs are a side column on desktop and a horizontally snapping row of cards on phones. On phones a fixed tab bar sits along the bottom with safe-area padding, and the page reserves 112px beneath content for it.

Rhythm is a 4px grid: 8 to 12px inside clusters, 16 to 20px between card elements, 20 to 28px card padding, 48 to 64px between a section heading and its content.

## Elevation & Depth

A hybrid of tonal layering and two soft shadows. The slate ground, white cards and ground-tinted tiles do most of the work; shadows are diffuse and low, there to separate a card from the ground rather than to lift it dramatically. Floating layers (the currency picker sheet, the phone tab bar) are translucent and blurred instead of solid.

### Shadow Vocabulary
- **Card** (`0 1px 2px rgba(18,24,40,.05), 0 1px 1px rgba(18,24,40,.03)`): every resting card and panel.
- **Raised** (`0 2px 4px rgba(18,24,40,.04), 0 8px 20px -8px rgba(18,24,40,.12)`): the primary object of a view: the pair hero, the saved-pairs column, the landing example card and showcase fragments.
- **Sheet** (white at 72% with 24px blur and 180% saturation, a 1px bright top edge, and a two-layer slate shadow): modal sheets only. Becomes solid white under reduced transparency and a plain bordered canvas under forced colours.

### Named Rules
**The Soft Lift Rule.** Only two resting shadows exist, card and raised. Depth beyond that comes from translucency for floating layers, never from heavier or offset shadows.

## Shapes

Rounded, never sharp, and never blobby. Containers run 20px (cards), 16px (tiles, pair rows, the AI summary block, inner figure boxes) and 14px (inputs, method boxes, window tiles). Every control that a finger presses is a full pill: buttons, nav links, chips, tags, the score chip. Flags are tiny rectangles at 2 to 5px. Borders are 1px hairlines; dashed borders are reserved for absence and potential: a missing day, a "save this pair" button, the dashed divider between score parts.

**The Readable Text Rule.** No text under 11px, and 12px for labels, dates and figures. Text on white or ground is slate-600 (#475569) or darker when it carries information; slate-400 is for arrows, dots and icons only. Anything tapped has a 44px area, even when the mark is 16px, and two areas never overlap.

**The Honest Gap Rule.** Missing data is drawn, not filled: a dashed outline where a day has no rate, an em dash with its reason where a figure cannot be measured. Never a zero, never a blank.

## Components

### Buttons
Pill-shaped, confident, and quick to answer a press.
- **Shape:** full pill (9999px), 48px tall for page-level actions, 40px in headers, 36px for chips, 44px minimum for in-card actions.
- **Primary:** measured fill, white 15.5px semibold text, 24px side padding, a faint blue under-glow; hover deepens to measured-deep.
- **Quiet:** white with a control-line border and strong-ink text; hover darkens the border and tints to ground.
- **Dark:** ink fill with white text, used for the header call to action and as the inverse button on the dark closing panel (which flips to a white button).
- **Dashed save:** transparent with a dashed control-line border; hover turns measured-soft with a measured-line border.
- **Text link:** semibold measured or body-slate text, underline on hover with a 4px offset.
- **Press / Focus:** every button scales to 0.97 over 100ms (soft surfaces 0.985 over 120ms); keyboard focus draws a 2px outline at 2px offset. Disabled is 50% opacity with a not-allowed cursor.

### Chips and Tags
- **Score chip:** measured-soft pill with measured-line border and measured-deep text, a band-coloured dot, the score in tabular figures.
- **Example / Planned tag:** possible-soft pill, possible-line border, possible text at 12px semibold with a small amber dot. Marks every sample figure and every planned feature.
- **Data date:** white pill with hairline border and a direction-up dot, stating the date the rates are for.

### Cards / Containers
- **Corner Style:** 20px.
- **Background:** surface white; tiles inside use ground at half opacity with 16px corners.
- **Shadow Strategy:** card at rest, raised for the primary object (see Elevation & Depth).
- **Border:** 1px hairline always; an unusual-day or caveat card swaps to possible-line border on a possible-soft fill.
- **Internal Padding:** 20px, widening to 24 to 28px from sm.

### Inputs / Fields
- **Style:** white select with control-line border, 14px corners, 16px semibold ink text, a flag inset at the left and a chevron at the right; 13px semibold label above.
- **Focus:** the global 2px focus outline; hover darkens the border.
- **Error:** an inline 13px sentence in secondary slate announced as an alert, with the submit disabled.

### Navigation
- **Desktop:** logo and wordmark (19px bold) at left; 14.5px medium pill links in secondary slate, hover a translucent slate fill. The active page is a solid ink pill.
- **Phone:** a fixed bottom tab bar, white at 90% with blur, 52px targets, outline icons over 11.5px semibold labels; the active tab turns measured.

### Range Track (signature)
Today's rate placed between the period's low and high: a rounded track grading from well to measured-line, a measured dot ringed in white with today's figure above it, low and high in tabular figures beneath.

### Score Gauge (signature)
A semicircular 9px arc on a hairline track, filled in measured, the score centred in bold tabular figures; beside it, the four parts as thin measured bars on well tracks separated by dashed rules, each with its weight.

### Figure Trace (signature)
Where AI prose sits next to the figures it came from, each phrase carries a coloured underline matching a dot on its source figure; pointing at or focusing a phrase rings the figure in AI blue and steps the others back to 45% opacity.

## Do's and Don'ts

### Do:
- **Do** put every calculated number in the measured family and every AI-written sentence in the AI family, each introduced by its register dot.
- **Do** pair every green or red with an arrow, a sign, or words.
- **Do** set every figure in tabular figures and keep currency codes on the same line as their number.
- **Do** mark any sample or illustrative figure with the amber Example tag.
- **Do** draw missing days as dashed outlines and missing figures as an em dash with the reason.
- **Do** give every pressable control the 0.97 press and a visible focus outline, and keep the state change (colour, opacity) when reduced motion removes the travel.
- **Do** keep text at text-muted or darker on white, and at 11px or larger.

### Don't:
- **Don't** introduce a second hue to separate measured from AI; separate them by value, weight and fill.
- **Don't** use green or red for anything except a rise or a fall.
- **Don't** add a second typeface.
- **Don't** use shadows heavier than raised, or hard offset shadows.
- **Don't** place a small uppercase label above a headline as a kicker; the uppercase label only names a data field.
- **Don't** use text glyphs as icons (arrow characters beside a change, a letter "i" for info); use the outline SVG icon set. The arrow between two currency codes in a pair name is typography and stays.
- **Don't** render a missing value as 0 or leave it blank.
