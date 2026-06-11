# Infographics Module
## Rezo.ai Blog Automation System

An automated system for generating 8-10 infographic suggestions per article, complete with design specs, content, and AI prompts.

---

## Quick Start

```bash
# Generate infographics for any article
node -e "
const { generateInfographics, saveInfographicPlan } = require('./modules/infographicGenerator');
const fs = require('fs');

const article = fs.readFileSync('./output/your-article/article.md', 'utf-8');
const plan = generateInfographics(article, { count: 10 });
saveInfographicPlan(plan, './output/your-article/infographic-plan.md');
"
```

**Output:** Two files — `infographic-plan.md` (readable) and `infographic-plan.json` (structured data). Each infographic includes design specs, extracted content, and a ready-to-use AI prompt.

---

## JS Module: `modules/infographicGenerator.js`

### API

| Function | Description |
|----------|-------------|
| `generateInfographics(articleContent, options)` | Main pipeline — analyzes article, returns 8-10 infographic suggestions |
| `saveInfographicPlan(plan, outputPath)` | Saves plan as `.md` and `.json` |
| `getTemplates()` | Lists all available template types |
| `parseArticle(articleContent)` | Parses article into structured sections (supports markdown and plain text) |

### Options

```js
generateInfographics(article, {
  count: 10,                    // Number of infographics (default 10)
  excludeTemplates: [],         // Template IDs to skip
  preferTemplates: ['hub_spoke'] // Template IDs to prioritize
});
```

### Output Structure

Each infographic in the plan contains:

```json
{
  "index": 1,
  "templateType": "System Architecture Flow",
  "templateId": "system_architecture",
  "sectionHeading": "What Conversational AI Does in Healthcare",
  "fileName": "infographic-1-what-conversational-ai-does.png",
  "design": {
    "format": "16:9 landscape",
    "dimensions": "1920x1080px",
    "background": "#FFFFFF",
    "accentColor": "#e31c3d",
    "layoutDescription": "...",
    "structure": "...",
    "designNotes": "..."
  },
  "content": { "heading": "...", "keyPhrase": "...", "..." },
  "aiPrompt": "Full ready-to-use AI design prompt..."
}
```

---

## Design Specifications (Rezo.ai Brand)

### Colors
| Purpose | Hex Code | Usage |
|---------|----------|-------|
| Background | `#FFFFFF` | Always white — no exceptions |
| Text Primary | `#000000` | Headlines, body text, labels |
| Accent | `#e31c3d` | Icons, highlights, key phrases, CTAs |
| Accent Dark | `#8b0f20` | Pyramid top layers, emphasis |
| Accent Medium | `#c9162f` | Secondary accent elements |
| Accent Light | `#f5a3b3` | Borders, connecting lines, subtle accents |
| Accent Very Light | `#fce8ec` | Subtle card fills on key nodes |

**COLOR RULES:**
- Background is always `#FFFFFF`
- Main elements use only `#000000`, `#e31c3d`, and its shades
- Other colors (green, amber, cyan) used only very sparingly as small status indicators — never as backgrounds, card fills, or main elements
- No greys, blues, or other color families as primary elements

### Heading Rule
- Always one line, bold, black `#000000`
- One key phrase within the heading can be in `#e31c3d`
- No icons beside the main heading — text only

### Typography
| Element | Size | Weight |
|---------|------|--------|
| Main Heading | 24-32px | Bold, black |
| Section Headers | 18-20px | Bold, black or `#e31c3d` |
| Body Text | 14-16px | Regular, black |
| Small Labels | 12-14px | Regular, black |

### Format
- Always 16:9 landscape (1920x1080px)
- Rezo.ai logo always in top-left corner
- Generous margins on all sides — no elements touch edges
- No portrait, no square

### Icons
- Flat, line-based, 2px stroke weight
- Color: `#e31c3d` or `#000000` (white on colored backgrounds)
- Size: 32-48px for main icons, 16-24px for bullet icons

---

## Template Types

### 1. Hierarchical Flow
**ID:** `hierarchical_flow`
**Best For:** Processes with stages, multi-component systems, workflows with decision outcomes, multi-agent architectures

```
[Input/Trigger Node]
       |
  ┌────┼────┬────┐
[Node][Node][Node][Node]
  └────┼────┴────┘
  [Processing Node]
       |
  ┌────┼────┐
[Out1][Out2][Out3]
```

**Design:** Cards with thin `#f5a3b3` borders, rounded corners. Subtle `#fce8ec` fill on processing nodes. Curved bracket connecting lines. Outcome status pills (green/amber/red sparingly).

---

### 2. System Architecture Flow
**ID:** `system_architecture`
**Best For:** Omnichannel systems, AI platform overviews, contact center architecture, integration diagrams

```
[Channel 1] ──┐
[Channel 2] ──┤
[Channel 3] ──┼──>>> [AI System] ──→ [Knowledge Base]
[Channel 4] ──┤          |
[Channel 5] ──┘     ┌────┴────┐
              [Complex]  [Simple]
                  |          |
           [Ticketing]←──────┘
             ┌────┴────┐
        [Auto]    [Agent]
             └──[Resolved]──┘
```

**Design:** Channel inputs as white cards with icons. Central AI node with `#fce8ec` fill. Dashed black connecting lines. Resolution node: `#e31c3d` background, white text, checkmark.

---

### 3. Winding Numbered Path
**ID:** `winding_path`
**Best For:** Step-by-step guides, how-to processes, implementation steps, best practices, sequential recommendations

```
        (1) ── Step 1 Title
       /
      (2) ── Step 2 Title
       \
        (3) ── Step 3 Title
       /
      ...
```

**Design:** Numbered circles in solid `#e31c3d` with white numbers. S-curve path in `#f5a3b3`. Step titles in bold black. Minimal — no cards or boxes, just path + circles + labels.

---

### 4. Horizontal Stage Cards
**ID:** `horizontal_stages`
**Best For:** Evolution/maturity models, phase comparisons, progressive capabilities, technology stages

```
  STAGE 1        STAGE 2        STAGE 3        STAGE 4
┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐
│  Title   │  │  Title   │  │  Title   │  │  Title   │
│ - Item 1 │  │ - Item 1 │  │ - Item 1 │  │ - Item 1 │
│ - Item 2 │  │ - Item 2 │  │ - Item 2 │  │ - Item 2 │
└──────────┘  └──────────┘  └──────────┘  └──────────┘
```

**Design:** Stage labels in `#e31c3d` above cards. Cards with thin `#f5a3b3` borders, rounded corners, white background. Equal sizing.

---

### 5. Split Comparison Flow
**ID:** `split_comparison`
**Best For:** Before/after, traditional vs AI workflows, old vs new approaches, product comparisons

```
  Left (light bg)     VS     Right (red bg)
  [Step 1]                   [Step 1]
     ↓                          ↓
  [Step 2]                   [Step 2]
     ↓                          ↓
  [Outcome]                  [Outcome]
```

**Design:** Left half: light grey `#f5f5f5` with white cards. Right half: solid `#e31c3d` with white cards. Center: black circle with white "VS". Chevron arrows connecting steps.

---

### 6. Decision Tree
**ID:** `decision_tree`
**Best For:** Choosing between options, decision frameworks, scenario analysis, selection guides

```
     [Starting Question]
          |
   ┌──────┼──────┐
[Path 1] [Path 2] [Path 3]
   |       |       |
[Concl.] [Concl.] [Concl.]
```

**Design:** Starting node with thin black border. Curved lines in `#f5a3b3`. Path cards with rounded corners. Conclusion pills: solid `#e31c3d`, bold white text.

---

### 7. Pyramid / Layered Stack
**ID:** `pyramid_layers`
**Best For:** Capability hierarchies, maturity models, layered architectures, priority tiers

```
  ┌───────────────────────────┐
  │    Top Layer (darkest)    │  → Description
  ├───────────────────────────┤
  │   Middle Layer (medium)   │  → Description
  ├───────────────────────────┤
  │  Bottom Layer (lightest)  │  → Description
  └───────────────────────────┘
```

**Design:** Trapezoidal layers forming pyramid. Gradient from `#8b0f20` (top) through `#e31c3d` to `#f5a3b3` (bottom). White icons inside layers. Description text in black beside pyramid.

---

### 8. Benefits / Features Grid
**ID:** `benefits_grid`
**Best For:** Key benefits, feature highlights, capability overviews, value propositions

```
┌──────────┐  ┌──────────┐
│  Icon    │  │  Icon    │
│  Title   │  │  Title   │
│  Desc    │  │  Desc    │
└──────────┘  └──────────┘
┌──────────┐  ┌──────────┐
│  Icon    │  │  Icon    │
│  Title   │  │  Title   │
│  Desc    │  │  Desc    │
└──────────┘  └──────────┘
```

**Design:** Cards with thin `#f5a3b3` borders, rounded corners, white background. Icons in `#e31c3d` at top. Bold black titles. Equal card sizing.

---

### 9. Hub and Spoke
**ID:** `hub_spoke`
**Best For:** Platform features, ecosystem overviews, core capabilities, integration views

```
         [Spoke 1]
            |
[Spoke 6]--[HUB]--[Spoke 2]
            |
[Spoke 5]--+--[Spoke 3]
            |
         [Spoke 4]
```

**Design:** Central hub circle in `#e31c3d` with white text. Spoke lines in `#f5a3b3`. Outer nodes as small rounded cards with icon + title + description.

---

### 10. Comparison List
**ID:** `comparison_list`
**Best For:** Feature comparisons, old vs new capabilities, do vs don't lists

```
┌──────────────────┐  ┌──────────────────┐
│   Option A       │  │   Option B       │
│ ✗ Item 1         │  │ ✓ Item 1         │
│ ✗ Item 2         │  │ ✓ Item 2         │
│ ✗ Item 3         │  │ ✓ Item 3         │
└──────────────────┘  └──────────────────┘
```

**Design:** Two columns with transformation arrow in `#e31c3d`. X marks for limitations, checkmarks for advantages, both in `#e31c3d`.

---

### 11. Problem-Solution-Outcome Flow
**ID:** `flow_diagram`
**Best For:** Transformation stories, problem-solving narratives, ROI justification

```
┌──────────┐              ┌──────────┐
│ PROBLEM  │  ──→ [AI] ──→│ OUTCOME  │
│ - Pain 1 │              │ - Win 1  │
│ - Pain 2 │              │ - Win 2  │
└──────────┘              └──────────┘
```

**Design:** Problem card (thin black border). Solution bridge (`#e31c3d` background, white text). Outcome card (thin `#e31c3d` border). Left-to-right flow.

---

### 12. Checklist / Requirements
**ID:** `checklist`
**Best For:** Compliance checklists, evaluation criteria, must-have features, best practices

```
☑ [Item 1]           ☑ [Item 4]
  Description          Description
☑ [Item 2]           ☑ [Item 5]
  Description          Description
```

**Design:** Two-column layout. Checkboxes in `#e31c3d`. Bold black titles. Regular black descriptions.

---

## What NOT to Include in Infographics

- No external statistics or third-party data (e.g., "80% of companies..." or "Gartner predicts...")
- No stepped roadmap layouts (avoid staircase/ascending step designs)
- No grey, blue, green, or other color families as backgrounds or main elements
- No icons beside the main heading
- No portrait or square formats

---

## Icon Suggestions by Category

### Technology & AI
- Brain/circuit — AI, intelligence
- Robot — Automation, bots
- Shield/lock — Security, privacy
- Database — Data management
- Gear/cog — Operations, automation

### Communication
- Speech bubble — Conversations, chat
- Globe — Global, multilingual
- Headset — Voice, calls, contact center
- Envelope — Email

### Healthcare
- Medical cross — Health, clinical
- Heart — Wellness, patient satisfaction
- Bell — Reminders, alerts
- People — Teams, patients

### Business
- Chart/graph — Analytics, growth
- Clock/24-7 — Availability
- Dollar sign — Cost, ROI
- Rocket — Launch, scale

---

## Workflow

### Automated (Recommended)
1. Run `generateInfographics(article)` with the JS module
2. Review the generated `infographic-plan.md`
3. Copy AI prompts into your preferred AI design tool
4. Review generated designs against the Quality Checklist below

### Manual
1. Choose appropriate templates for each article section
2. Fill in content following the template structures
3. Use the AI prompts from the template definitions
4. Replace all `[PLACEHOLDERS]` with your content

---

## Quality Checklist

Before finalizing any infographic:

- [ ] Background is `#FFFFFF` (pure white)
- [ ] Layout is 16:9 landscape (1920x1080px)
- [ ] Rezo.ai logo in top-left corner
- [ ] Only `#FFFFFF`, `#000000`, `#e31c3d` and its shades used as main colors
- [ ] Other colors (green, amber, cyan) used only very sparingly as status indicators
- [ ] No grey, blue, or other color families as backgrounds or card fills
- [ ] Main heading is one line, bold black, with optional key phrase in `#e31c3d`
- [ ] No icons beside the main heading
- [ ] No external statistics or third-party source data
- [ ] Icons are flat, line-based, consistent style
- [ ] White space is generous and balanced
- [ ] No elements touch the canvas edges
- [ ] Design matches Rezo.ai brand aesthetic

---

## File Naming Convention

```
infographic-[number]-[description].png
```

**Examples:**
- `infographic-1-system-architecture-flow.png`
- `infographic-2-comparison-chatbot-vs-ai.png`
- `infographic-3-implementation-steps.png`

---

## Related Files

- `modules/infographicGenerator.js` — Main JS module for automated generation
- `html-to-image.js` — Convert HTML infographics to PNG
- `convert-to-docx.js` — Include infographics in Word documents
- `/output/[topic]/infographic-plan.md` — Generated plans stored with articles

---

**Module Version:** 2.0
**Last Updated:** March 2026
**Maintained By:** Rezo.ai Content Marketing Team
