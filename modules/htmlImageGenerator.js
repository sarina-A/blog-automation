/**
 * HTML Image Generator Module
 *
 * Generates infographic images by building HTML/CSS from the content tables
 * in infographic-suggestions.md, then using Puppeteer to screenshot them as PNGs.
 *
 * No API keys required. Fully offline. Drop-in alternative to geminiImageGenerator.js.
 *
 * Usage:
 *   const { generateImages } = require('./modules/htmlImageGenerator');
 *   await generateImages(infographicPlan, outputDir);
 */

const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const sharp = require('sharp');

// ─────────────────────────────────────────────────────────────────────────────
// CONFIG & BRAND
// ─────────────────────────────────────────────────────────────────────────────

const MODEL = 'html-puppeteer';
const DEFAULT_LOGO_SIZE = 84;
const DEFAULT_LOGO_MARGIN = 30;
const LOGO_PATH = path.join(__dirname, '..', 'assets', 'rezo-logo.png');

const BRAND = {
  bg: '#FFFFFF',
  text: '#000000',
  accent: '#e31c3d',
  accentDark: '#8b0f20',
  lightPink: '#f5a3b3',
  veryLightPink: '#fce8ec'
};

// ─────────────────────────────────────────────────────────────────────────────
// SVG ICON LIBRARY
// ─────────────────────────────────────────────────────────────────────────────

const ICONS = {
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  cross: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  arrowRight: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>`,
  arrowDown: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M12 5v14"/><path d="M5 12l7 7 7-7"/></svg>`,
  brain: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="1.8" stroke-linecap="round"><path d="M12 2a5 5 0 0 1 4.5 2.8A4 4 0 0 1 20 9a4 4 0 0 1-1.5 3.1A5 5 0 0 1 12 22a5 5 0 0 1-6.5-9.9A4 4 0 0 1 4 9a4 4 0 0 1 3.5-4.2A5 5 0 0 1 12 2z"/><path d="M12 2v20"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  chart: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg>`,
  people: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
  message: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  database: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>`,
  rocket: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/></svg>`,
  lightning: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  building: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M8 10h.01"/><path d="M16 10h.01"/><path d="M8 14h.01"/><path d="M16 14h.01"/></svg>`,
  globe: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  handshake: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M20.42 4.58a5.4 5.4 0 0 0-7.65 0l-.77.78-.77-.78a5.4 5.4 0 0 0-7.65 0C1.46 6.7 1.33 10.28 4 13l8 8 8-8c2.67-2.72 2.54-6.3.42-8.42z"/></svg>`,
  scale: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M16 3l5 5-5 5"/><path d="M21 8H9"/><path d="M8 21l-5-5 5-5"/><path d="M3 16h12"/></svg>`,
  layers: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  cart: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>`,
  medical: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M2 12h20"/></svg>`,
  car: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M5 17h14M5 17a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1l2-3h8l2 3h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/></svg>`,
  signal: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><path d="M2 20h.01"/><path d="M7 20v-4"/><path d="M12 20v-8"/><path d="M17 20V8"/><path d="M22 4v16"/></svg>`,
  robot: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><circle cx="8" cy="16" r="1" fill="${BRAND.accent}"/><circle cx="16" cy="16" r="1" fill="${BRAND.accent}"/></svg>`,
  monitor: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
  smartphone: `<svg viewBox="0 0 24 24" fill="none" stroke="${BRAND.accent}" stroke-width="2" stroke-linecap="round"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`,
};

// Simple icon picker based on keywords in text
function pickIcon(text) {
  const t = text.toLowerCase();
  if (t.includes('phone') || t.includes('voice') || t.includes('call') || t.includes('ivr')) return ICONS.phone;
  if (t.includes('chat') || t.includes('message') || t.includes('whatsapp') || t.includes('messaging')) return ICONS.message;
  if (t.includes('brain') || t.includes('nlu') || t.includes('nlp') || t.includes('intelligence') || t.includes('understanding') || t.includes('comprehension')) return ICONS.brain;
  if (t.includes('clock') || t.includes('24/7') || t.includes('availability') || t.includes('round-the-clock')) return ICONS.clock;
  if (t.includes('shield') || t.includes('security') || t.includes('privacy') || t.includes('governance') || t.includes('consistent') || t.includes('insurance') || t.includes('debt')) return ICONS.shield;
  if (t.includes('chart') || t.includes('insight') || t.includes('analytic') || t.includes('data')) return ICONS.chart;
  if (t.includes('people') || t.includes('team') || t.includes('human') || t.includes('collaboration') || t.includes('productivity')) return ICONS.people;
  if (t.includes('database') || t.includes('data readiness') || t.includes('enterprise system') || t.includes('crm')) return ICONS.database;
  if (t.includes('rocket') || t.includes('launch') || t.includes('pilot') || t.includes('deploy')) return ICONS.rocket;
  if (t.includes('lightning') || t.includes('fast') || t.includes('resolution') || t.includes('speed') || t.includes('instant')) return ICONS.lightning;
  if (t.includes('building') || t.includes('bank') || t.includes('financial')) return ICONS.building;
  if (t.includes('globe') || t.includes('omnichannel') || t.includes('channel')) return ICONS.globe;
  if (t.includes('search') || t.includes('identify') || t.includes('find') || t.includes('magnif')) return ICONS.search;
  if (t.includes('handshake') || t.includes('handoff') || t.includes('escalat')) return ICONS.handshake;
  if (t.includes('scale') || t.includes('scalab') || t.includes('grow') || t.includes('expand')) return ICONS.scale;
  if (t.includes('layer') || t.includes('stack') || t.includes('architecture')) return ICONS.layers;
  if (t.includes('user') || t.includes('profile') || t.includes('customer profile')) return ICONS.user;
  if (t.includes('cart') || t.includes('commerce') || t.includes('retail') || t.includes('shop')) return ICONS.cart;
  if (t.includes('medical') || t.includes('health') || t.includes('hospital')) return ICONS.medical;
  if (t.includes('car') || t.includes('auto') || t.includes('vehicle')) return ICONS.car;
  if (t.includes('signal') || t.includes('telecom') || t.includes('network') || t.includes('logistics')) return ICONS.signal;
  if (t.includes('robot') || t.includes('chatbot') || t.includes('bot') || t.includes('ai handles') || t.includes('automated')) return ICONS.robot;
  if (t.includes('monitor') || t.includes('website') || t.includes('browser') || t.includes('web')) return ICONS.monitor;
  if (t.includes('mobile') || t.includes('app')) return ICONS.smartphone;
  if (t.includes('generation') || t.includes('response') || t.includes('nlg') || t.includes('generative')) return ICONS.message;
  if (t.includes('route') || t.includes('dialogue') || t.includes('flow') || t.includes('orchestrat')) return ICONS.scale;
  if (t.includes('input') || t.includes('speech') || t.includes('capture')) return ICONS.phone;
  if (t.includes('learn') || t.includes('loop') || t.includes('feedback') || t.includes('machine learning')) return ICONS.chart;
  if (t.includes('integration') || t.includes('api') || t.includes('connect') || t.includes('plug')) return ICONS.database;
  return ICONS.chart; // fallback
}

// ─────────────────────────────────────────────────────────────────────────────
// SHARED HTML HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function baseStyles() {
  return `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      background: ${BRAND.bg};
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
    }
    .canvas {
      width: 1920px;
      height: 1080px;
      background: ${BRAND.bg};
      padding: 50px 80px 60px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .header {
      text-align: center;
      padding-bottom: 24px;
      flex-shrink: 0;
    }
    .header h1 {
      font-size: 46px;
      font-weight: 700;
      color: ${BRAND.text};
      line-height: 1.2;
    }
    .header h1 .accent { color: ${BRAND.accent}; }
    .content-area {
      flex: 1;
      display: flex;
      align-items: stretch;
      justify-content: center;
      min-height: 0;
    }
    .content-area > * { width: 100%; display: flex; flex-direction: column; justify-content: center; }
    .bottom-bar {
      flex-shrink: 0;
      padding-top: 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .bottom-bar .brand { font-size: 14px; font-weight: 700; color: ${BRAND.accent}; }
    .icon-box {
      width: 40px; height: 40px;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .icon-box svg { width: 30px; height: 30px; }
    .icon-badge {
      width: 56px; height: 56px;
      border-radius: 50%;
      background: ${BRAND.veryLightPink};
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .icon-badge svg { width: 28px; height: 28px; }
    .num-badge {
      width: 48px; height: 48px;
      border-radius: 50%;
      background: ${BRAND.accent};
      color: #fff;
      display: flex; align-items: center; justify-content: center;
      font-size: 20px; font-weight: 700; flex-shrink: 0;
    }
  `;
}

function accentHeading(heading) {
  // Try to find a 2-3 word key phrase to accent
  const patterns = [
    /Conversational AI/i, /Agentic AI/i, /AI Brain/i, /AI Spectrum/i,
    /Human-AI Collaboration/i, /Conversational AI/i, /AI Conversations/i,
    /Enterprise Leaders/i, /Customer Service/i
  ];
  for (const p of patterns) {
    if (p.test(heading)) {
      return heading.replace(p, (m) => `<span class="accent">${m}</span>`);
    }
  }
  // Fallback: accent the first phrase after "of", "to", "for", or accent last 2 words
  const words = heading.split(' ');
  if (words.length > 3) {
    const mid = Math.floor(words.length / 2);
    const accented = words.slice(mid - 1, mid + 1).join(' ');
    return heading.replace(accented, `<span class="accent">${accented}</span>`);
  }
  return heading;
}

function wrapHtml(title, extraStyles, headingHtml, innerContent) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>${baseStyles()}${extraStyles}</style>
</head>
<body>
  <div class="canvas">
    <div class="header"><h1>${headingHtml}</h1></div>
    <div class="content-area"><div>${innerContent}</div></div>
    <div class="bottom-bar">
      <span class="brand">rezo.ai</span>
    </div>
  </div>
</body>
</html>`;
}

// ─────────────────────────────────────────────────────────────────────────────
// MARKDOWN PARSER
// ─────────────────────────────────────────────────────────────────────────────

function parseContentTable(section) {
  const tableMatch = section.match(/\*\*Content:\*\*\s*\n([\s\S]*?)(?=\n\*\*)/);
  if (!tableMatch) return { headers: [], rows: [] };

  const lines = tableMatch[1].trim().split('\n').filter(l => l.trim().startsWith('|'));
  if (lines.length < 3) return { headers: [], rows: [] };

  const parseLine = (line) => line.split('|').map(c => c.trim()).filter(c => c);

  const headers = parseLine(lines[0]);
  // Skip separator line (line[1])
  const rows = lines.slice(2).map(parseLine);

  return { headers, rows };
}

function detectLayoutType(headingLine) {
  const match = headingLine.match(/\(([^)]+)\)\s*$/);
  if (!match) return 'gridCards';

  const type = match[1].trim().toLowerCase();
  const map = {
    'process flow': 'processFlow',
    'comparison': 'comparison',
    'use case overview': 'gridCards',
    'benefits overview': 'gridCards',
    'transformation': 'transformation',
    'architecture': 'architecture',
    'system diagram': 'architecture',
    'roadmap': 'roadmap',
    'timeline': 'timeline',
    'collaboration model': 'collaboration',
    'collaboration': 'collaboration'
  };
  return map[type] || 'gridCards';
}

function parseMarkdownPlan(content) {
  const infographics = [];
  const sections = content.split(/^## Infographic \d+:/m).slice(1);

  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];

    const headingLine = section.match(/^(.+?)(?:\n|$)/);
    const sectionHeading = headingLine ? headingLine[1].trim() : `Infographic ${i + 1}`;
    const layoutType = detectLayoutType(sectionHeading);

    const displayHeadingMatch = section.match(/\*\*Heading:\*\*\s*(.+)/);
    const heading = displayHeadingMatch ? displayHeadingMatch[1].trim() : sectionHeading.replace(/\s*\([^)]+\)\s*$/, '');

    const fileMatch = section.match(/\*\*Filename:\*\*\s*`?([^`\n]+)`?/);
    const fileName = fileMatch ? fileMatch[1].trim() : `infographic-${i + 1}.png`;

    const contentTable = parseContentTable(section);

    // Also keep the aiPrompt for compatibility
    const promptMatch = section.match(/\*\*Nanobanana Prompt:\*\*\s*\n```\n([\s\S]*?)\n```/);
    const aiPrompt = promptMatch ? promptMatch[1].trim() : null;

    if (contentTable.rows.length > 0) {
      infographics.push({
        index: i + 1,
        sectionHeading: sectionHeading.replace(/\s*\([^)]+\)\s*$/, '').trim(),
        heading,
        fileName,
        layoutType,
        contentTable,
        aiPrompt
      });
    }
  }

  return infographics;
}

// ─────────────────────────────────────────────────────────────────────────────
// LAYOUT TEMPLATES
// ─────────────────────────────────────────────────────────────────────────────

function renderProcessFlow(data) {
  const { heading, contentTable } = data;
  const rows = contentTable.rows;

  const styles = `
    .flow-container {
      display: flex; align-items: stretch; justify-content: center; gap: 14px;
    }
    .flow-step {
      flex: 1;
      background: #fff; border: 1.5px solid ${BRAND.lightPink};
      border-radius: 14px; padding: 40px 22px 36px;
      text-align: center;
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
    }
    .flow-step .step-title { font-size: 20px; font-weight: 700; color: ${BRAND.text}; margin: 20px 0 16px; }
    .flow-step .step-desc { font-size: 17px; color: ${BRAND.text}; line-height: 1.65; }
    .flow-arrow {
      display: flex; align-items: center; flex-shrink: 0;
    }
    .flow-arrow svg { width: 28px; height: 28px; }
    .num-badge.flow-num { width: 56px; height: 56px; font-size: 24px; }
    .flow-step .icon-box svg { width: 36px; height: 36px; }
  `;

  let cards = '';
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const title = r[1] || r[0];
    const desc = r[2] || r[1] || '';
    const icon = pickIcon(title + ' ' + desc);

    cards += `
      <div class="flow-step">
        <div class="num-badge flow-num">${i + 1}</div>
        <div class="icon-box" style="margin: 18px auto 0;">${icon}</div>
        <div class="step-title">${title}</div>
        <div class="step-desc">${desc}</div>
      </div>`;
    if (i < rows.length - 1) {
      cards += `<div class="flow-arrow">${ICONS.arrowRight}</div>`;
    }
  }

  return wrapHtml(heading, styles, accentHeading(heading), `<div class="flow-container">${cards}</div>`);
}

function renderComparison(data) {
  const { heading, contentTable } = data;
  const { headers, rows } = contentTable;
  const colCount = headers.length - 1;

  const styles = `
    .comp-table {
      width: 100%; border-collapse: separate; border-spacing: 0;
    }
    .comp-table th {
      padding: 28px 32px; font-size: 22px; font-weight: 700; text-align: center;
      border-bottom: 3px solid ${BRAND.accent};
    }
    .comp-table th:first-child { text-align: left; border-bottom-color: ${BRAND.lightPink}; width: 220px; }
    .comp-table th.highlight { background: ${BRAND.accent}; color: #fff; border-radius: 14px 14px 0 0; }
    .comp-table td {
      padding: 26px 32px; font-size: 17px; color: ${BRAND.text};
      border-bottom: 1px solid ${BRAND.veryLightPink}; vertical-align: middle;
    }
    .comp-table td:first-child { font-weight: 700; font-size: 17px; color: ${BRAND.text}; }
    .comp-table tr:nth-child(even) td { background: ${BRAND.veryLightPink}; }
    .comp-table td.highlight-col { border-left: 2px solid ${BRAND.accent}; border-right: 2px solid ${BRAND.accent}; }
    .comp-table tr:last-child td.highlight-col { border-bottom: 2px solid ${BRAND.accent}; border-radius: 0 0 14px 14px; }
  `;

  const highlightIdx = Math.min(2, colCount);

  let headerRow = '<tr><th></th>';
  for (let c = 1; c < headers.length; c++) {
    const cls = c === highlightIdx ? ' class="highlight"' : '';
    headerRow += `<th${cls}>${headers[c]}</th>`;
  }
  headerRow += '</tr>';

  let bodyRows = '';
  for (const row of rows) {
    bodyRows += '<tr>';
    for (let c = 0; c < row.length; c++) {
      const cls = c === highlightIdx ? ' class="highlight-col"' : '';
      bodyRows += c === 0 ? `<td>${row[c]}</td>` : `<td${cls}>${row[c]}</td>`;
    }
    bodyRows += '</tr>';
  }

  return wrapHtml(heading, styles, accentHeading(heading), `<table class="comp-table">${headerRow}${bodyRows}</table>`);
}

function renderGridCards(data) {
  const { heading, contentTable } = data;
  const { headers, rows } = contentTable;
  const count = rows.length;
  const cols = count <= 4 ? 2 : 3;

  const styles = `
    .grid {
      display: grid; grid-template-columns: repeat(${cols}, 1fr);
      gap: 24px;
    }
    .grid-card {
      background: #fff; border: 1.5px solid ${BRAND.lightPink};
      border-radius: 14px; padding: 34px 28px;
      display: flex; gap: 20px; align-items: flex-start;
    }
    .grid-card-body { flex: 1; }
    .grid-card-title { font-size: 20px; font-weight: 700; color: ${BRAND.text}; margin-bottom: 12px; }
    .grid-card-desc { font-size: 17px; color: ${BRAND.text}; line-height: 1.6; }
    .grid-card-list { font-size: 17px; color: ${BRAND.text}; line-height: 1.7; padding-left: 18px; margin-top: 4px; }
    .grid-card-list li { margin-bottom: 2px; }
  `;

  let cards = '';
  for (const row of rows) {
    const title = row[0];
    const icon = pickIcon(title);
    const rest = row.slice(1);
    let descHtml;
    if (rest.length === 1 && rest[0].includes(',')) {
      const items = rest[0].split(',').map(s => s.trim()).filter(s => s);
      descHtml = '<ul class="grid-card-list">' + items.map(it => `<li>${it}</li>`).join('') + '</ul>';
    } else {
      descHtml = `<div class="grid-card-desc">${rest.join(' — ')}</div>`;
    }

    cards += `
      <div class="grid-card">
        <div class="icon-badge">${icon}</div>
        <div class="grid-card-body">
          <div class="grid-card-title">${title}</div>
          ${descHtml}
        </div>
      </div>`;
  }

  return wrapHtml(heading, styles, accentHeading(heading), `<div class="grid">${cards}</div>`);
}

function renderTransformation(data) {
  const { heading, contentTable } = data;
  const { headers, rows } = contentTable;

  const styles = `
    .transform {
      display: grid; grid-template-columns: 1fr 100px 1fr; gap: 0;
      align-items: stretch; height: 100%;
    }
    .panel { padding: 44px 40px; border-radius: 14px; display: flex; flex-direction: column; justify-content: center; flex: 1; }
    .panel-before { background: ${BRAND.veryLightPink}; border: 1.5px solid ${BRAND.lightPink}; }
    .panel-after { background: #fff; border: 2px solid ${BRAND.accent}; }
    .panel-title { font-size: 24px; font-weight: 700; color: ${BRAND.text}; margin-bottom: 28px; display: flex; align-items: center; gap: 12px; }
    .panel-item { display: flex; align-items: flex-start; gap: 14px; padding: 18px 0; font-size: 18px; color: ${BRAND.text}; line-height: 1.5; }
    .panel-item + .panel-item { border-top: 1px solid ${BRAND.lightPink}; }
    .center-arrow {
      display: flex; align-items: center; justify-content: center;
    }
    .arrow-circle {
      width: 76px; height: 76px; border-radius: 50%;
      background: ${BRAND.accent}; display: flex; align-items: center; justify-content: center;
    }
    .arrow-circle svg { width: 36px; height: 36px; stroke: #fff; }
  `;

  let beforeItems = '';
  let afterItems = '';
  for (const row of rows) {
    beforeItems += `<div class="panel-item"><div class="icon-box">${ICONS.cross}</div><div>${row[0]}</div></div>`;
    afterItems += `<div class="panel-item"><div class="icon-box">${ICONS.check}</div><div>${row[1] || ''}</div></div>`;
  }

  const inner = `
    <div class="transform">
      <div class="panel panel-before">
        <div class="panel-title"><div class="icon-box">${ICONS.cross}</div> ${headers[0] || 'Before'}</div>
        ${beforeItems}
      </div>
      <div class="center-arrow">
        <div class="arrow-circle">
          <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
        </div>
      </div>
      <div class="panel panel-after">
        <div class="panel-title"><div class="icon-box">${ICONS.check}</div> ${headers[1] || 'After'}</div>
        ${afterItems}
      </div>
    </div>`;

  return wrapHtml(heading, styles, accentHeading(heading), inner);
}

function renderArchitecture(data) {
  const { heading, contentTable } = data;
  const { rows } = contentTable;

  const styles = `
    .arch-stack {
      display: flex; flex-direction: column; align-items: center; gap: 6px;
      padding: 0 60px; height: 100%;
    }
    .arch-layer {
      width: 100%; display: flex; align-items: center; gap: 28px;
      padding: 24px 40px; border-radius: 14px; border: 1.5px solid ${BRAND.lightPink};
      flex: 1;
    }
    .arch-layer:nth-child(odd) { background: #fff; }
    .arch-layer:nth-child(even) { background: ${BRAND.veryLightPink}; }
    .arch-label { font-size: 18px; font-weight: 700; color: ${BRAND.accent}; min-width: 200px; }
    .arch-tech { font-size: 18px; font-weight: 600; color: ${BRAND.text}; min-width: 260px; }
    .arch-desc { font-size: 17px; color: ${BRAND.text}; flex: 1; }
    .arch-arrow { text-align: center; padding: 2px 0; }
    .arch-arrow svg { width: 24px; height: 24px; }
  `;

  let items = '';
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const icon = pickIcon(r.join(' '));
    items += `
      <div class="arch-layer">
        <div class="icon-badge">${icon}</div>
        <div class="arch-label">${r[0]}</div>
        <div class="arch-tech">${r[1] || ''}</div>
        <div class="arch-desc">${r[2] || ''}</div>
      </div>`;
    if (i < rows.length - 1) {
      items += `<div class="arch-arrow">${ICONS.arrowDown}</div>`;
    }
  }

  return wrapHtml(heading, styles, accentHeading(heading), `<div class="arch-stack">${items}</div>`);
}

function renderRoadmap(data) {
  const { heading, contentTable } = data;
  const rows = contentTable.rows;

  const styles = `
    .roadmap-wrap {
      position: relative; padding: 0 20px;
    }
    .roadmap-line {
      position: absolute; top: 28px; left: 80px; right: 80px;
      height: 4px; background: ${BRAND.lightPink}; border-radius: 2px; z-index: 0;
    }
    .roadmap {
      display: flex; align-items: flex-start; justify-content: center; gap: 18px;
      position: relative; z-index: 1;
    }
    .road-step {
      flex: 1; text-align: center; display: flex; flex-direction: column;
    }
    .road-step .num-badge { margin: 0 auto 20px; flex-shrink: 0; width: 56px; height: 56px; font-size: 24px; }
    .road-card {
      background: #fff; border: 1.5px solid ${BRAND.lightPink};
      border-radius: 14px; padding: 32px 24px; text-align: left;
    }
    .road-card-title { font-size: 20px; font-weight: 700; color: ${BRAND.text}; margin-bottom: 16px; }
    .road-card-desc { font-size: 17px; color: ${BRAND.text}; line-height: 1.7; }
  `;

  let steps = '';
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const title = r[1] || r[0];
    const desc = r[2] || r[1] || '';
    const icon = pickIcon(title + ' ' + desc);
    steps += `
      <div class="road-step">
        <div class="num-badge">${i + 1}</div>
        <div class="road-card">
          <div class="icon-box" style="margin-bottom: 10px;">${icon}</div>
          <div class="road-card-title">${title}</div>
          <div class="road-card-desc">${desc}</div>
        </div>
      </div>`;
  }

  const inner = `
    <div class="roadmap-wrap">
      <div class="roadmap-line"></div>
      <div class="roadmap">${steps}</div>
    </div>`;

  return wrapHtml(heading, styles, accentHeading(heading), inner);
}

function renderTimeline(data) {
  const { heading, contentTable } = data;
  const rows = contentTable.rows;

  const lineY = 50; // percentage from top where the line sits

  const styles = `
    .timeline-wrap { position: relative; width: 100%; height: 100%; }
    .timeline-line {
      position: absolute; top: ${lineY}%; left: 40px; right: 40px;
      height: 4px; background: ${BRAND.lightPink}; border-radius: 2px;
      transform: translateY(-50%);
    }
    .timeline-line::after {
      content: ''; position: absolute; right: -8px; top: -6px;
      border: 8px solid transparent; border-left: 12px solid ${BRAND.accent};
    }
    .timeline-items {
      position: relative; z-index: 1; width: 100%; height: 100%;
    }
    .timeline-item {
      position: absolute; text-align: center;
      width: ${Math.floor(80 / rows.length)}%;
    }
    .tl-dot {
      width: 20px; height: 20px; border-radius: 50%;
      background: ${BRAND.accent}; margin: 0 auto;
    }
    .tl-card {
      background: #fff; border: 1.5px solid ${BRAND.lightPink};
      border-radius: 14px; padding: 24px 20px; text-align: center;
    }
    .tl-connector {
      width: 2px; background: ${BRAND.lightPink}; margin: 0 auto;
      height: 24px;
    }
    .tl-era { font-size: 15px; font-weight: 700; color: ${BRAND.accent}; margin-bottom: 8px; }
    .tl-title { font-size: 18px; font-weight: 700; color: ${BRAND.text}; margin-bottom: 8px; }
    .tl-desc { font-size: 15px; color: ${BRAND.text}; line-height: 1.5; }
    .tl-current .tl-dot { width: 28px; height: 28px; box-shadow: 0 0 0 6px ${BRAND.veryLightPink}; }
  `;

  const itemWidth = 80 / rows.length;
  let items = '';
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const pos = i % 2 === 0 ? 'above' : 'below';
    const isCurrent = i === rows.length - 2;
    const leftPct = 10 + i * itemWidth;
    const card = `<div class="tl-card"><div class="tl-era">${r[0]}</div><div class="tl-title">${r[1] || ''}</div><div class="tl-desc">${r[2] || ''}</div></div>`;

    if (pos === 'above') {
      // Card above line: bottom of card area is at lineY%
      items += `
        <div class="timeline-item${isCurrent ? ' tl-current' : ''}" style="left: ${leftPct}%; bottom: ${100 - lineY}%; transform: translateY(10px);">
          ${card}
          <div class="tl-connector"></div>
          <div class="tl-dot"></div>
        </div>`;
    } else {
      // Card below line: top of card area is at lineY%
      items += `
        <div class="timeline-item${isCurrent ? ' tl-current' : ''}" style="left: ${leftPct}%; top: ${lineY}%; transform: translateY(-10px);">
          <div class="tl-dot"></div>
          <div class="tl-connector"></div>
          ${card}
        </div>`;
    }
  }

  const inner = `
    <div class="timeline-wrap">
      <div class="timeline-line"></div>
      <div class="timeline-items">${items}</div>
    </div>`;

  return wrapHtml(heading, styles, accentHeading(heading), inner);
}

function renderCollaboration(data) {
  const { heading, contentTable } = data;
  const { rows } = contentTable;

  const styles = `
    .collab-wrap {
      display: flex; flex-direction: column; height: 100%;
    }
    .collab-top {
      text-align: center; padding: 20px 30px;
      background: ${BRAND.veryLightPink}; border-radius: 12px;
      font-size: 20px; font-weight: 700; color: ${BRAND.text};
      flex-shrink: 0;
    }
    .collab-funnel { text-align: center; padding: 14px 0; flex-shrink: 0; }
    .collab-funnel svg { width: 44px; height: 44px; }
    .collab-lanes {
      display: grid; grid-template-columns: repeat(${rows.length}, 1fr);
      gap: 28px; flex: 1; align-items: stretch;
    }
    .collab-lane {
      border-radius: 14px; padding: 36px 30px; border: 1.5px solid ${BRAND.lightPink};
      display: flex; flex-direction: column;
    }
    .collab-lane:first-child { background: ${BRAND.veryLightPink}; }
    .collab-lane:nth-child(2) { border-left: 3px solid ${BRAND.accent}; }
    .lane-icon { text-align: center; margin-bottom: 16px; }
    .lane-icon svg { width: 44px; height: 44px; }
    .lane-title { font-size: 22px; font-weight: 700; color: ${BRAND.text}; text-align: center; margin-bottom: 8px; }
    .lane-subtitle { font-size: 17px; font-weight: 600; color: ${BRAND.accent}; text-align: center; margin-bottom: 20px; }
    .lane-list { font-size: 17px; color: ${BRAND.text}; line-height: 1.8; padding-left: 20px; flex: 1; }
    .lane-list li { margin-bottom: 8px; }
  `;

  let lanes = '';
  for (const row of rows) {
    const taskType = row[0] || '';
    const handledBy = row[1] || '';
    const examples = row[2] || '';
    const icon = pickIcon(handledBy + ' ' + taskType);
    const items = examples.split(',').map(s => s.trim()).filter(s => s);

    lanes += `
      <div class="collab-lane">
        <div class="lane-icon">${icon}</div>
        <div class="lane-title">${handledBy}</div>
        <div class="lane-subtitle">${taskType}</div>
        <ul class="lane-list">${items.map(it => `<li>${it}</li>`).join('')}</ul>
      </div>`;
  }

  const inner = `
    <div class="collab-wrap">
      <div class="collab-top">Incoming Customer Queries</div>
      <div class="collab-funnel">${ICONS.arrowDown}</div>
      <div class="collab-lanes">${lanes}</div>
    </div>`;

  return wrapHtml(heading, styles, accentHeading(heading), inner);
}

// ─────────────────────────────────────────────────────────────────────────────
// LAYOUT REGISTRY
// ─────────────────────────────────────────────────────────────────────────────

const LAYOUT_REGISTRY = {
  processFlow: renderProcessFlow,
  comparison: renderComparison,
  gridCards: renderGridCards,
  transformation: renderTransformation,
  architecture: renderArchitecture,
  roadmap: renderRoadmap,
  timeline: renderTimeline,
  collaboration: renderCollaboration
};

function generateHtml(infographic) {
  const renderer = LAYOUT_REGISTRY[infographic.layoutType] || LAYOUT_REGISTRY.gridCards;
  return renderer(infographic);
}

// ─────────────────────────────────────────────────────────────────────────────
// HTML → PNG (PUPPETEER)
// ─────────────────────────────────────────────────────────────────────────────

async function renderHtmlToPng(browser, htmlString, outputPath) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  await page.setContent(htmlString, { waitUntil: 'networkidle0' });

  const canvas = await page.$('.canvas');
  if (canvas) {
    await canvas.screenshot({ path: outputPath, type: 'png' });
  } else {
    await page.screenshot({ path: outputPath, type: 'png', clip: { x: 0, y: 0, width: 1920, height: 1080 } });
  }
  await page.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// LOGO OVERLAY
// ─────────────────────────────────────────────────────────────────────────────

async function overlayLogo(imageBuffer, logoSize = DEFAULT_LOGO_SIZE, margin = DEFAULT_LOGO_MARGIN) {
  if (!fs.existsSync(LOGO_PATH)) {
    console.warn('   Warning: Logo file not found at assets/rezo-logo.png — skipping logo overlay');
    return imageBuffer;
  }

  const logo = await sharp(fs.readFileSync(LOGO_PATH))
    .resize(logoSize, logoSize, { fit: 'inside' })
    .toBuffer();

  return sharp(Buffer.from(imageBuffer))
    .composite([{
      input: logo,
      top: margin,
      left: margin
    }])
    .toBuffer();
}

// ─────────────────────────────────────────────────────────────────────────────
// IMAGE GENERATION
// ─────────────────────────────────────────────────────────────────────────────

async function generateSingleImage(infographic, outputDir, browser, logoOptions = {}) {
  const { logoSize = DEFAULT_LOGO_SIZE, logoMargin = DEFAULT_LOGO_MARGIN, skipLogo = false, saveHtml = false } = logoOptions;
  const fileName = infographic.fileName || `infographic-${infographic.index}.png`;
  const filePath = path.join(outputDir, fileName);

  try {
    console.log(`   Generating image ${infographic.index}: ${infographic.sectionHeading} [${infographic.layoutType}]...`);

    const html = generateHtml(infographic);

    // Optionally save HTML for debugging
    if (saveHtml) {
      const htmlPath = filePath.replace(/\.png$/, '.html');
      fs.writeFileSync(htmlPath, html);
    }

    await renderHtmlToPng(browser, html, filePath);

    // Overlay logo
    if (!skipLogo) {
      const imageBuffer = fs.readFileSync(filePath);
      const withLogo = await overlayLogo(imageBuffer, logoSize, logoMargin);
      fs.writeFileSync(filePath, withLogo);
    }

    console.log(`   Saved: ${fileName}`);
    return { success: true, filePath, fileName };
  } catch (err) {
    console.error(`   Failed image ${infographic.index}: ${err.message}`);
    return { success: false, filePath, fileName, error: err.message };
  }
}

async function generateImages(plan, outputDir, options = {}) {
  const { logoSize, logoMargin, skipLogo, saveHtml } = options;
  const logoOptions = { logoSize, logoMargin, skipLogo, saveHtml };

  if (!plan || !plan.infographics || plan.infographics.length === 0) {
    console.log('   No infographics to generate.');
    return { total: 0, succeeded: 0, failed: 0, results: [] };
  }

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  console.log(`\nGenerating ${plan.infographics.length} infographic images (HTML → PNG, no API needed)...\n`);

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const results = [];
  try {
    for (const infographic of plan.infographics) {
      const result = await generateSingleImage(infographic, outputDir, browser, logoOptions);
      results.push(result);
    }
  } finally {
    await browser.close();
  }

  const succeeded = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;

  console.log(`\nImage generation complete: ${succeeded}/${results.length} succeeded`);
  if (failed > 0) {
    console.log(`   ${failed} image(s) failed — check errors above`);
  }

  return { total: results.length, succeeded, failed, results };
}

async function generateFromMarkdown(markdownPath, outputDir, options = {}) {
  if (!fs.existsSync(markdownPath)) {
    throw new Error(`Markdown file not found: ${markdownPath}`);
  }

  const content = fs.readFileSync(markdownPath, 'utf-8');
  const infographics = parseMarkdownPlan(content);

  if (infographics.length === 0) {
    throw new Error('No infographic content tables found in the markdown file.');
  }

  const dir = outputDir || path.dirname(markdownPath);
  const plan = { infographics, totalInfographics: infographics.length };

  return generateImages(plan, dir, options);
}

// ─────────────────────────────────────────────────────────────────────────────
// EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  generateImages,
  generateSingleImage,
  generateFromMarkdown,
  parseMarkdownPlan,
  overlayLogo,
  generateHtml,
  MODEL
};
