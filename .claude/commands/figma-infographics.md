# Figma Infographic Generator

Generate infographic designs in Figma from Nanobanana prompts.

## Input
The path to an infographics.md file: $ARGUMENTS

## Workflow

Follow these steps exactly:

### Step 1: Parse the infographics
Run this command and read the JSON output:
```
node figma-prep.js $ARGUMENTS
```
This gives you the list of infographics with their Nanobanana prompts.

### Step 2: Generate HTML for each infographic
For EACH infographic in the parsed list:

1. Read the `nanobananaPrompt` carefully — it contains the full design specification
2. Generate high-quality HTML/CSS that faithfully implements the design described in the prompt
3. Use the `figmaPrep` module to save the HTML:
   ```javascript
   const { wrapHtml, saveHtml } = require('./modules/figmaPrep');
   const innerHtml = `... your generated HTML/CSS ...`;
   const fullHtml = wrapHtml(innerHtml, infographic.heading);
   saveHtml(infographic.fileName, fullHtml, outputDir);
   ```
   In practice, write each HTML file directly to the output directory using the Write tool. Use the `wrapHtml` structure from figmaPrep.js as the outer shell.

**HTML Generation Rules:**
- Canvas: exactly 1920x1080px white background
- Font: Inter (loaded from Google Fonts via the wrapHtml shell)
- Colors ONLY: `#000000` (text), `#e31c3d` (accent/icons/highlights), `#FFFFFF` (background), `#f5a3b3` (borders/lines), `#fce8ec` (subtle tints)
- NO other colors — no greys, blues, greens
- Rounded corners: 12-16px on cards
- Thin borders: 1-2px
- Flat line-based SVG icons with 2px stroke in #e31c3d
- No gradients, no heavy shadows, no 3D effects
- Generous padding/margins — nothing touches the edges
- Use CSS Grid or Flexbox for layout (not absolute positioning)
- All text and content must be inline (no external resources except Google Fonts)
- Use inline SVGs for all icons — do NOT reference external icon files

### Step 3: Start the local server
Run in background:
```
node figma-prep.js $ARGUMENTS --serve
```
Note the base URL from the output (usually http://127.0.0.1:3847).

### Step 4: Push to Figma
For the FIRST infographic:
1. Call `mcp__figma__generate_figma_design` WITHOUT outputMode to get capture instructions
2. Follow the instructions to capture the localhost URL for the first HTML file
3. Use `outputMode: "newFile"` to create a new Figma file
4. Poll with `captureId` every 5 seconds until status is 'completed'
5. Note the `fileKey` from the response

For REMAINING infographics:
1. Call `mcp__figma__generate_figma_design` with `outputMode: "existingFile"` and the `fileKey`
2. Capture each HTML file's localhost URL
3. Poll until complete

### Step 5: Clean up
Stop the background server process.

### Step 6: Present results
Show the user:
- The Figma file link
- How many infographics were generated
- Remind them they can tweak designs in Figma and export as PNG

## Important Notes
- Do NOT modify any existing files (htmlImageGenerator.js, geminiImageGenerator.js, etc.)
- Each infographic should be a separate page in the Figma file
- The HTML must render correctly at exactly 1920x1080 — Figma captures what it sees
- Make the designs professional, balanced, and enterprise-grade
- Use the content from the Nanobanana prompt, not generic placeholder text
