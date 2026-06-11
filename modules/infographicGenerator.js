/**
 * Infographic Generator Module
 *
 * Analyzes blog articles and generates 8-10 infographic suggestions
 * with design specifications, structured content tables, and detailed AI prompts.
 *
 * Industry-agnostic: works with any article topic by extracting
 * structural patterns (comparisons, processes, use cases, etc.)
 * rather than matching domain-specific keywords.
 *
 * Dynamic layouts: each infographic gets a unique layout composed
 * from the content shape. Multiple visual approaches per content type
 * ensure variety across articles.
 *
 * Output format matches hand-crafted quality standard:
 * - Heading field for each infographic
 * - Structured content table (markdown table)
 * - Detailed AI prompt ("Nanobanana Prompt")
 * - Best Placement instruction
 * - Summary placement guide at the end
 *
 * Rezo.ai Brand System:
 * - Background: always #FFFFFF
 * - Heading: one line, bold, black #000000, key phrase in #e31c3d
 * - Accent: #e31c3d and shades (#f5a3b3, #fce8ec, #c9162f, #8b0f20)
 * - Other colors: only very sparingly as tiny status indicators
 * - No external statistics or third-party data
 * - Format: 16:9 landscape (1920x1080px)
 * - Professional, clean, SaaS-company aesthetic
 * - Generous margins on all sides — nothing touches edges
 */

const fs = require('fs');
const path = require('path');

// ─────────────────────────────────────────────────────────────────────────────
// BRAND CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const BRAND = {
  background: '#FFFFFF',
  textPrimary: '#000000',
  accent: '#e31c3d',
  accentShades: {
    dark: '#8b0f20',
    medium: '#c9162f',
    light: '#f5a3b3',
    veryLight: '#fce8ec'
  },
  format: '16:9 landscape',
  dimensions: '1920x1080px',
  font: 'modern professional sans-serif (Inter, DM Sans, or similar)',
  headingRule: 'One line, bold, black #000000. Key phrase in #e31c3d.',
  colorRule: 'Only #FFFFFF, #000000, #e31c3d and its shades (#f5a3b3, #fce8ec). Other colors only as tiny status indicators (green/amber pills) — never as backgrounds or main elements.'
};

/**
 * Common prompt prefix used by all infographics.
 */
const PROMPT_PREFIX = `Design a clean, minimal landscape infographic on a pure white FFFFFF background with generous margins on all four sides so no element touches the edges. Use a modern, professional sans-serif font with clear hierarchy (bold for headings, regular for labels), matching a corporate SaaS style. Use accent color e31c3d for icons, arrows, and highlights.

Only use three colors: black 000000 for text, e31c3d for icons and highlights, and white FFFFFF for backgrounds. For card borders and connecting lines, use f5a3b3 (light pink). For subtle card background tints, use fce8ec (very light pink). No greys, blues, greens, or any other color as a main element. The only exception is very small status indicator pills (green/amber) used sparingly.

Clean lines, rounded corners (12-16px) on all cards, thin borders (1-2px), flat line-based icons with 2px stroke. No gradients, no heavy shadows, no 3D effects. Subtle drop shadows (2px blur, 5-10% opacity) are acceptable on cards.`;

// ─────────────────────────────────────────────────────────────────────────────
// ARTICLE PARSER
// ─────────────────────────────────────────────────────────────────────────────

function isPlainTextHeading(text, prevBlank, nextBlank) {
  if (!prevBlank || !nextBlank) return false;
  if (text.length > 80 || text.length < 4) return false;
  if (text.endsWith('.') || text.endsWith(',') || text.endsWith(';')) return false;
  if (text.startsWith('|') || text.startsWith('-') || text.startsWith('*')) return false;
  const words = text.split(/\s+/);
  if (words.length > 12) return false;
  const capitalizedWords = words.filter(w => /^[A-Z]/.test(w));
  return capitalizedWords.length >= words.length * 0.4;
}

function parseArticle(articleContent) {
  let rawLines = articleContent.split('\n');

  // Skip YAML frontmatter (lines between --- delimiters at the start)
  if (rawLines.length > 0 && rawLines[0].trim() === '---') {
    let endIdx = -1;
    for (let i = 1; i < rawLines.length; i++) {
      if (rawLines[i].trim() === '---') { endIdx = i; break; }
    }
    if (endIdx > 0) rawLines = rawLines.slice(endIdx + 1);
  }

  const lines = rawLines.map(l => l.trim());
  const isBlank = lines.map(l => l === '');

  const headingCandidates = [];
  let title = '';

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i];
    if (!trimmed) continue;
    const prevBlank = i === 0 || isBlank[i - 1];
    const nextBlank = i === lines.length - 1 || isBlank[i + 1];

    if (trimmed.startsWith('### ')) {
      headingCandidates.push({ idx: i, level: 3, text: trimmed.replace(/^#+\s*/, '') });
      continue;
    }
    if (trimmed.startsWith('## ')) {
      headingCandidates.push({ idx: i, level: 2, text: trimmed.replace(/^#+\s*/, '') });
      continue;
    }
    if (trimmed.startsWith('# ')) {
      if (!title) title = trimmed.replace(/^#+\s*/, '');
      else headingCandidates.push({ idx: i, level: 1, text: trimmed.replace(/^#+\s*/, '') });
      continue;
    }
    if (!title) { title = trimmed; continue; }
    if (isPlainTextHeading(trimmed, prevBlank, nextBlank)) {
      headingCandidates.push({ idx: i, level: 0, text: trimmed });
    }
  }

  // Assign levels to plain-text headings
  for (let h = 0; h < headingCandidates.length; h++) {
    if (headingCandidates[h].level !== 0) continue;
    const nextH = h + 1 < headingCandidates.length ? headingCandidates[h + 1].idx : lines.length;
    let contentLines = 0;
    for (let j = headingCandidates[h].idx + 1; j < nextH; j++) {
      if (lines[j] && !isBlank[j]) contentLines++;
    }
    headingCandidates[h]._contentLines = contentLines;
    headingCandidates[h].level = 2;
  }

  // Container headings absorb following headings as level 3
  for (let h = 0; h < headingCandidates.length; h++) {
    if (headingCandidates[h]._contentLines === undefined) continue;
    if (headingCandidates[h].level !== 2 || headingCandidates[h]._contentLines > 1) continue;
    let refLines = 0;
    let absorbed = 0;
    for (let c = h + 1; c < headingCandidates.length && absorbed < 5; c++) {
      if (headingCandidates[c].level !== 2) continue;
      if (headingCandidates[c]._contentLines === undefined) break;
      if (headingCandidates[c]._contentLines <= 1) break;
      if (absorbed === 0) {
        refLines = headingCandidates[c]._contentLines;
      } else if (refLines > 0 && headingCandidates[c]._contentLines < refLines * 0.5) {
        break;
      }
      headingCandidates[c].level = 3;
      absorbed++;
    }
  }

  // Build sections
  const sections = [];
  let currentSection = null;
  const headingMap = new Map();
  headingCandidates.forEach(h => headingMap.set(h.idx, h));

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i];
    if (!trimmed) continue;
    if (trimmed === title) continue;

    const heading = headingMap.get(i);

    if (heading && heading.level <= 2) {
      if (currentSection) sections.push(currentSection);
      currentSection = {
        heading: heading.text,
        subSections: [],
        content: [],
        tables: [],
        lists: [],
        hasTable: false,
        hasList: false
      };
      continue;
    }

    if (heading && heading.level === 3 && currentSection) {
      currentSection.subSections.push({ heading: heading.text, content: [], lists: [] });
      continue;
    }

    if (!currentSection) continue;

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      if (!trimmed.match(/^\|[-\s|:]+\|$/)) {
        currentSection.tables.push(trimmed);
        currentSection.hasTable = true;
      }
      continue;
    }

    if (trimmed.match(/^[-*]\s/) || trimmed.match(/^\d+\.\s/)) {
      const item = trimmed.replace(/^[-*\d.]+\s*/, '');
      currentSection.lists.push(item);
      currentSection.hasList = true;
      if (currentSection.subSections.length > 0) {
        currentSection.subSections[currentSection.subSections.length - 1].lists.push(item);
      }
      continue;
    }

    currentSection.content.push(trimmed);
    if (currentSection.subSections.length > 0) {
      currentSection.subSections[currentSection.subSections.length - 1].content.push(trimmed);
    }
  }

  if (currentSection) sections.push(currentSection);
  return { title, sections };
}

// ─────────────────────────────────────────────────────────────────────────────
// CONTENT SYNTHESIS HELPERS
// ─────────────────────────────────────────────────────────────────────────────

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'and', 'or', 'but', 'of', 'in', 'to', 'for', 'from', 'with', 'on',
  'at', 'by', 'how', 'what', 'why', 'when', 'where', 'which', 'who',
  'your', 'its', 'now', 'this', 'that', 'more', 'do', 'does', 'did',
  'has', 'have', 'had', 'not', 'no', 'so', 'if', 'as', 'it', 'we',
  'they', 'you', 'he', 'she', 'our', 'their', 'will', 'can', 'could',
  'would', 'should', 'may', 'might', 'about', 'also', 'very', 'just',
  'than', 'then', 'here', 'there', 'these', 'those', 'each', 'every',
  'all', 'any', 'both', 'few', 'many', 'much', 'most', 'some', 'other'
]);

// Filler sentence patterns to always skip
const FILLER_PATTERNS = [
  /^(this is|let us|here is|rather than|consider this|it is|these are|that is)/i,
  /^(businesses looking|for a deeper|for enterprises|if you are|you know)/i,
  /^(the question|the answer|the key|the result|the impact|the numbers|the best)/i,
  /^(according to|as mentioned|as noted|as we|as discussed)/i,
  /^(in this|in fact|in other|in addition|in summary|in short)/i,
  /^(one dimension|one of|one thing|there is|there are)/i,
  /^with \d+%/i,  // "With 70% of online carts abandoned"
  /^(voice is|the market|the global|consumer spending)/i,
  /^(that same|perhaps the|the convergence|the trajectory)/i,
  /^instead of\b/i,  // "Instead of blasting a generic discount popup"
  /\d+%\s+(faster|slower|more|less|higher|lower|better|worse|improvement|increase|decrease|reduction)/i,  // stat comparisons
  /^(shoppers?|customers?|consumers?)\s+(who|that|can|will|are|have|complete|spend|report)\b/i,  // audience-as-subject stats
  /^these\s+(are|interventions?|tools?|systems?|solutions?|approaches?|capabilities?)\b/i,  // "These interventions work..."
  /^(it|this|that)\s+also\b/i,  // secondary/addendum sentences
  /\balso\s+extend/i,  // "Voice AI also extends into..."
  /\blike these\b/i,  // conversational filler "like these"
  /^(AI.driven|AI.powered)\s+interactions?\s+like\b/i,  // "AI-driven interactions like these"
  /\bchanges?\s+the\s+equation\b/i,  // vague metaphor
  /^conversational AI\s+(changes|is|works|uses|does)\b/i,  // generic subject-as-description
  /\bup to \d+%/i,  // "recovers up to 35%"
  /\b\d+%\s+of\b/i,  // "49% of consumers report"
];

// Company/brand names to filter from conclusions and descriptions
const COMPANY_PATTERN = /^(Sephora|H&M|Walmart|Domino|Solo|Mister|McKinsey|Gartner|Salesforce|Forrester|PwC|Deloitte|Cisco|According|Precedence)/i;
// Broader company mention filter (for content that mentions brands mid-sentence)
const CONTAINS_COMPANY = /\b(Sephora|H&M|Walmart|Domino's?|Solo Brands?|Mister Spex|McKinsey|Gartner|Salesforce|Forrester|PwC|Deloitte|Cisco)\b/i;

function extractTopic(title) {
  const clean = title
    .replace(/^(how|what|why|when|where|the|a)\s+/i, '')
    .replace(/\s*[?!.]+$/, '')
    .replace(/\s+(is|are|can|will|does|do)\s+.*$/i, '')
    // Remove common title modifiers
    .replace(/\s+(explained|101|basics|fundamentals|demystified)\b/i, '');

  const forInMatch = clean.match(/^(.+?)\s+(?:for|in)\s+(.+)$/i);
  if (forInMatch) {
    const domain = cleanDomain(forInMatch[2].trim());
    return { subject: forInMatch[1].trim(), domain, full: clean.trim() };
  }

  const colonMatch = clean.match(/^(.+?):\s*(.+)$/);
  if (colonMatch) {
    const domain = cleanDomain(colonMatch[2].trim());
    return { subject: colonMatch[1].trim(), domain, full: clean.trim() };
  }

  return { subject: clean.trim(), domain: '', full: clean.trim() };
}

/**
 * Clean domain string by removing subtitles, generic descriptors, and verb-phrase subtitles.
 */
function cleanDomain(domain) {
  let cleaned = domain
    // Remove subtitle patterns: "A Complete Guide", "The Definitive Resource"
    .replace(/:\s*(a |the )?(complete |comprehensive |ultimate |essential |definitive )?(guide|overview|handbook|primer|introduction|breakdown|resource).*$/i, '')
    .replace(/\s*[-—–]\s+(a |the )?(complete |comprehensive )?.*$/i, '')
    // Remove verb-phrase subtitles: "Transforming Customer Conversations..."
    .replace(/^(transforming|understanding|exploring|building|creating|mastering|unlocking|leveraging|improving|driving|delivering)\s+.+$/i, '')
    .trim();

  // If domain was entirely a verb-phrase subtitle, return empty
  return cleaned;
}

function extractKeyPhrase(heading) {
  const compoundPatterns = [
    /\b(conversational ai|artificial intelligence|machine learning|generative ai|agentic ai)\b/i,
    /\b(customer experience|customer service|customer support|contact center)\b/i,
    /\b(natural language processing|natural language understanding)\b/i,
    /\b(voice commerce|conversational commerce|voice assistants?)\b/i,
    /\b(digital transformation|data analytics|deep learning|speech analytics)\b/i,
    /\b(supply chain|real estate|mental health|human resources)\b/i,
    /\b(ai (?:agents?|powered|driven|tools|models|systems|assistants?))\b/i,
    /\b(cart abandonment|product discovery|brand loyalty)\b/i,
    /\b(implementation|automation|optimization|transformation)\b/i,
  ];

  for (const p of compoundPatterns) {
    const m = heading.match(p);
    if (m) return m[0];
  }

  const words = heading.split(/\s+/).filter(w => !STOPWORDS.has(w.toLowerCase()));
  if (words.length >= 2) return words.slice(0, 2).join(' ');
  return words[0] || heading.split(/\s+/).pop();
}

function synthesizeLabel(heading, maxWords = 5) {
  let text = heading.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  text = text
    .replace(/^(how|what|why|when|where)\s+(is|are|does|do|can|will|to)\s+/i, '')
    .replace(/^(is|are|does|do)\s+/i, '')
    .trim();

  const phaseMatch = text.match(/^(Phase|Step|Stage)\s+\d+:?\s*(.+)$/i);
  if (phaseMatch) {
    const desc = phaseMatch[2].trim();
    const descWords = desc.split(/\s+/);
    if (descWords.length <= maxWords) return `${phaseMatch[1]} ${text.match(/\d+/)[0]}: ${desc}`;
    return `${phaseMatch[1]} ${text.match(/\d+/)[0]}: ${trimAtBreak(descWords, maxWords)}`;
  }

  const words = text.split(/\s+/);
  if (words.length <= maxWords) return text;
  return trimAtBreak(words, maxWords);
}

function trimAtBreak(words, maxWords) {
  const danglers = new Set(['for', 'in', 'with', 'from', 'and', 'or', 'that', 'which',
    'through', 'across', 'without', 'beyond', 'about', 'the', 'a', 'an', 'is', 'are',
    'to', 'of', 'by', 'on', 'at', 'its', 'your', 'our', 'their']);
  let end = Math.min(maxWords, words.length);
  while (end > 2 && danglers.has(words[end - 1].toLowerCase().replace(/[,;:—–]$/, ''))) end--;
  let result = words.slice(0, end).join(' ');
  return result.replace(/[,;:—–]+$/, '').trim();
}

function cleanHeadingToNoun(heading) {
  let text = heading
    .replace(/^(how|why|what|when|where)\s+/i, '')
    .replace(/\s+(is|are|was|were|has|have|can|will|does|do)\s+.*$/i, '')
    .replace(/\s+that\s+.*$/i, '')
    .replace(/\s+you\s+.*$/i, '')
    .replace(/\s*[—–-]\s+.*$/, '')
    .replace(/\s*\(.*?\)/, '')
    .trim();
  if (text.split(/\s+/).length > 5) text = synthesizeLabel(text, 4);
  return text;
}

/**
 * Extract a clean, purpose-written description from section content.
 * Skips company-specific examples and filler. Composes from heading + content if needed.
 */
function synthesizeDescription(section, maxLength = 65) {
  // First try: list items (usually concise and general)
  if (section.lists && section.lists.length > 0) {
    for (const item of section.lists) {
      const clean = item.split(/[.!?]/)[0].trim();
      if (clean.length >= 10 && clean.length <= maxLength && !isFiller(clean) && !CONTAINS_COMPANY.test(clean)) {
        return clean;
      }
    }
  }

  // Second try: content sentences — skip company mentions, examples, and filler
  // Also try extracting verb phrases from sentences that start with "It uses/does/etc."
  if (section.content && section.content.length > 0) {
    for (const line of section.content) {
      const sentences = line.split(/(?<=[.!?])\s+/);
      for (const s of sentences) {
        const clean = s.replace(/[.!?]+$/, '').trim();
        if (COMPANY_PATTERN.test(clean) || CONTAINS_COMPANY.test(clean)) continue;
        if (/^[A-Z][a-z]+'s\s+/.test(clean)) continue;

        // Try to extract a verb phrase from "It/This uses/does/enables..." sentences
        const verbPhraseMatch = clean.match(/^(?:It|This)\s+(?:uses|does|enables|helps|lets|allows|creates|delivers|provides|offers|handles|can)\s+(.+)/i);
        if (verbPhraseMatch) {
          let phrase = verbPhraseMatch[1].trim();
          if (!phrase.includes('"')) {
            // Try clause splitting first
            const clause = phrase.split(/(?<!\d)[,—–](?!\d)/)[0].trim();
            if (clause.length >= 15 && clause.length <= maxLength && !CONTAINS_COMPANY.test(clause)) {
              return capitalizeFirst(clause);
            }
            // If clause is too long, trim at word boundary (allow up to 11 words to avoid mid-phrase cuts)
            if (clause.length > maxLength) {
              const trimmed = trimAtBreak(clause.split(/\s+/), 11);
              if (trimmed.length >= 15 && trimmed.length <= maxLength && !CONTAINS_COMPANY.test(trimmed)) {
                return capitalizeFirst(trimmed);
              }
            }
          }
        }

        if (isFiller(clean)) continue;

        // For sentences containing quotes, try extracting text before the quote
        if (clean.includes('"') || clean.includes('\u201C') || clean.includes('\u201D')) {
          let beforeQuote = clean.split(/["\u201C\u201D]/)[0].trim().replace(/[,—–:]+$/, '').trim();
          // Trim trailing dangling fragments like "and the ubiquitous", "including the latest"
          beforeQuote = beforeQuote.replace(/\s+(?:and|including|such as|like|or)\b.*$/, '').trim();
          beforeQuote = beforeQuote.replace(/[,—–:]+$/, '').trim();
          if (beforeQuote.length >= 15 && beforeQuote.length <= maxLength && !isFiller(beforeQuote) && !CONTAINS_COMPANY.test(beforeQuote)) {
            return beforeQuote;
          }
        }

        if (clean.length >= 15 && clean.length <= maxLength) return clean;
        if (!clean.includes('"') && !clean.includes('\u201C')) {
          const clause = clean.split(/(?<!\d)[,—–](?!\d)/)[0].trim();
          if (clause.length >= 15 && clause.length <= maxLength && !isFiller(clause) && !CONTAINS_COMPANY.test(clause)) {
            return clause;
          }
        }
      }
    }
  }

  // Fallback: compose an action-oriented phrase from heading keywords
  return composeUseCasePhrase(section.heading, maxLength);
}

/**
 * Compose a clean action-oriented description from a heading.
 * Produces phrases like "AI-powered product recommendations through natural conversation"
 * rather than raw article fragments.
 */
function composeUseCasePhrase(heading, maxLength = 65) {
  // FIRST: try the action map — these produce the cleanest descriptions
  const actionMap = [
    [/product\s+discovery/i, 'AI-guided product recommendations via conversation'],
    [/cart\s+abandon/i, 'Real-time AI nudges that recover abandoned carts'],
    [/post.?purchase|after.?sale|order\s+support/i, 'Automated order tracking, returns, and exchanges'],
    [/voice\s+commerce/i, 'Voice-enabled shopping via smart speakers'],
    [/customer\s+service|customer\s+support/i, 'AI-powered customer service across all channels'],
    [/personali[sz]/i, 'Personalized interactions driven by AI insights'],
    [/onboard/i, 'Streamlined onboarding through guided AI conversations'],
    [/loyalty|retention/i, 'AI-driven loyalty and customer retention programs'],
    [/complaint|escalat/i, 'Intelligent complaint handling and escalation routing'],
    [/self.?service/i, 'AI-powered self-service for common customer queries'],
    [/recommend/i, 'Smart product recommendations based on customer behavior'],
    [/sentiment|emotion/i, 'Real-time sentiment analysis for better interactions'],
    [/quality|compliance|monitor/i, 'Automated quality monitoring and compliance checks'],
    [/agent\s+assist|agent\s+support/i, 'AI tools that empower human agents in real time'],
    [/analytic|insight/i, 'Actionable insights from customer interaction data'],
    [/channel|omnichannel/i, 'Seamless experience across all customer channels'],
  ];

  for (const [pattern, desc] of actionMap) {
    if (pattern.test(heading)) {
      return desc.length <= maxLength ? desc : desc.substring(0, maxLength);
    }
  }

  // Generic fallback: clean heading to noun form
  let noun = heading
    .replace(/\s*[?!]+$/, '')
    .replace(/^(how|what|why|when|where)\s+/i, '')
    .replace(/\s+that\s+.*$/i, '')
    .replace(/\s+(is|are|was|were|has|have|can|will|does|do)\s+.*$/i, '')
    .replace(/^(why|how)\s+/i, '')
    .trim();
  if (noun.length <= maxLength) return noun;
  return synthesizeLabel(heading, 8);
}

function capitalizeFirst(text) {
  if (!text) return text;
  return fixAcronyms(text.charAt(0).toUpperCase() + text.slice(1));
}

/**
 * Fix common acronyms that may appear in lowercase due to article extraction.
 */
function fixAcronyms(text) {
  if (!text) return text;
  return text
    .replace(/\bai\b/gi, 'AI')
    .replace(/\bnlp\b/gi, 'NLP')
    .replace(/\bcrm\b/gi, 'CRM')
    .replace(/\bllm\b/gi, 'LLM')
    .replace(/\bsms\b/gi, 'SMS')
    .replace(/\bkpi\b/gi, 'KPI')
    .replace(/\bwismo\b/gi, 'WISMO')
    .replace(/\basr\b/gi, 'ASR')
    .replace(/\bcx\b/gi, 'CX')
    .replace(/\bAI powered\b/g, 'AI-powered')
    .replace(/\bAI driven\b/g, 'AI-driven');
}

/**
 * Compose a meaningful short description from a section heading.
 * Produces actionable phrases rather than just repeating the heading noun.
 */
function composeFromHeading(heading, maxLength = 65) {
  // Remove question marks, "how/what/why" prefixes
  let text = heading
    .replace(/\s*[?!]+$/, '')
    .replace(/^(how|what|why|when|where)\s+/i, '')
    .replace(/\s+that\s+.*$/i, '')
    .trim();

  // If heading contains a verb phrase after "is/are", extract the full phrase
  const verbMatch = text.match(/^(.+?)\s+(is|are|was|has|have)\s+(.+)$/i);
  if (verbMatch && verbMatch[3].length <= maxLength) {
    return capitalizeFirst(verbMatch[3].replace(/[.!?]+$/, '').trim());
  }

  // Remove trailing verb phrases for a clean noun
  text = text.replace(/\s+(is|are|was|were|has|have|can|will|does|do)\s+.*$/i, '').trim();

  if (text.length <= maxLength) return text;
  return synthesizeLabel(heading, 8);
}

/**
 * Synthesize clean short phrases from section content (for bullet lists).
 * Produces purpose-written style phrases, not raw sentence extractions.
 */
function synthesizeBullets(section, count = 3) {
  const bullets = [];

  // Priority 1: sub-section headings (already concise labels)
  if (section.subSections && section.subSections.length >= count) {
    return section.subSections.slice(0, count).map(s => {
      const label = cleanHeadingToNoun(s.heading);
      return label.length <= 50 ? label : synthesizeLabel(s.heading, 6);
    });
  }

  // Priority 2: list items
  if (section.lists && section.lists.length > 0) {
    for (const item of section.lists) {
      const clean = item.split(/[.!?]/)[0].trim();
      if (clean.length >= 8 && clean.length <= 55 && !isFiller(clean) && !COMPANY_PATTERN.test(clean) && !CONTAINS_COMPANY.test(clean)) {
        bullets.push(clean);
        if (bullets.length >= count) return bullets;
      }
    }
  }

  // Priority 3: content sentences — extract KEY PHRASE, not full sentence
  if (section.content) {
    for (const line of section.content) {
      const sentences = line.split(/(?<=[.!?])\s+/);
      for (const s of sentences) {
        const clean = s.replace(/[.!?]+$/, '').trim();
        if (isFiller(clean) || COMPANY_PATTERN.test(clean) || CONTAINS_COMPANY.test(clean)) continue;
        // Extract first clause only for brevity
        let phrase = clean;
        if (!clean.includes('"') && clean.length > 55) {
          phrase = clean.split(/(?<!\d)[,—–](?!\d)/)[0].trim();
        }
        if (phrase.length >= 12 && phrase.length <= 55) {
          bullets.push(phrase);
          if (bullets.length >= count) return bullets;
        }
      }
    }
  }

  return bullets;
}

function isFiller(text) {
  return FILLER_PATTERNS.some(p => p.test(text));
}

/**
 * Extract the first meaningful sentence from a section.
 * Multi-pass approach with increasingly relaxed constraints.
 */
function getFirstSentence(section, maxLen = 65) {
  if (!section.content || section.content.length === 0) return '';

  const candidates = [];
  for (const line of section.content) {
    const sentences = line.split(/(?<=[.!?])\s+/);
    for (const s of sentences) {
      const clean = s.replace(/[.!?]+$/, '').trim();
      if (clean.length >= 15) candidates.push(clean);
    }
  }

  // Pass 1: find a clean sentence that fits
  for (const clean of candidates) {
    if (isFiller(clean) || COMPANY_PATTERN.test(clean) || CONTAINS_COMPANY.test(clean)) continue;
    if (/^[A-Z][a-z]+'s\s+/.test(clean)) continue;
    if (clean.length <= maxLen) return clean;
    if (!clean.includes('"')) {
      const clause = clean.split(/(?<!\d)[,—–](?!\d)/)[0].trim();
      if (clause.length >= 20 && clause.length <= maxLen && !isFiller(clause) && !CONTAINS_COMPANY.test(clause)) return clause;
    }
  }

  // Pass 2: truncate a longer sentence
  for (const clean of candidates) {
    if (isFiller(clean) || COMPANY_PATTERN.test(clean) || CONTAINS_COMPANY.test(clean)) continue;
    if (!clean.includes('"')) {
      const clause = clean.split(/(?<!\d)[,—–](?!\d)/)[0].trim();
      if (clause.length >= 20 && clause.length <= maxLen) return clause;
    }
    return trimAtBreak(clean.split(/\s+/), 10);
  }

  return '';
}

/**
 * Extract a concise outcome/result phrase from section content.
 * Looks for action-oriented language that describes results.
 */
function extractOutcome(section, fallbackTitle, skipText) {
  if (!section.content) return `Improved ${fallbackTitle.toLowerCase()} outcomes`;

  const outcomeWords = /\b(increase|improve|boost|reduce|deliver|enable|drive|convert|recover|automat|result|achiev|create|build|higher|faster|better|lower|complete|save|enhance|transform|streamline|optimize)/i;
  const skipLower = skipText ? skipText.toLowerCase() : '';

  for (const line of section.content) {
    const sentences = line.split(/(?<=[.!?])\s+/);
    for (const s of sentences) {
      const clean = s.replace(/[.!?]+$/, '').trim();
      if (clean.length < 15 || isFiller(clean) || COMPANY_PATTERN.test(clean) || CONTAINS_COMPANY.test(clean)) continue;
      if (/^[A-Z][a-z]+'s\s+/i.test(clean)) continue;
      // Skip if too similar to the description
      if (skipLower && clean.toLowerCase().includes(skipLower.substring(0, 30).toLowerCase())) continue;
      if (outcomeWords.test(clean)) {
        let candidate = clean;
        if (!clean.includes('"') && clean.length > 50) {
          candidate = clean.split(/(?<!\d)[,—–](?!\d)/)[0].trim();
        }
        if (candidate.length > 55) candidate = trimAtBreak(candidate.split(/\s+/), 8);
        if (candidate.length >= 15 && !CONTAINS_COMPANY.test(candidate)) return candidate;
      }
    }
  }

  // Compose a meaningful outcome from the heading concept
  const outcomeMap = [
    [/product\s+discovery/i, 'Higher conversion through personalized recommendations'],
    [/cart\s+abandon/i, 'Recovered revenue from abandoned shopping carts'],
    [/post.?purchase|order\s+support/i, 'Faster resolution and improved customer loyalty'],
    [/voice\s+commerce/i, 'Faster purchases through hands-free voice interactions'],
    [/customer\s+service|customer\s+support/i, 'Reduced costs with improved customer satisfaction'],
    [/personali[sz]/i, 'Deeper engagement through tailored experiences'],
    [/loyalty|retention/i, 'Higher retention rates and customer lifetime value'],
    [/analytic|insight/i, 'Data-driven decisions for better customer outcomes'],
  ];

  for (const [pattern, outcome] of outcomeMap) {
    if (pattern.test(fallbackTitle) || pattern.test(section.heading || '')) {
      return outcome;
    }
  }

  return `Improved ${fallbackTitle.toLowerCase()} outcomes`;
}

function suggestIcon(text) {
  const lower = text.toLowerCase();
  const map = [
    [/chat|conversation|message|dialog|messaging/, 'speech-bubble'],
    [/voice|call|phone|speak/, 'headset'],
    [/email|mail|inbox/, 'mail'],
    [/social|community/, 'people'],
    [/cart|shopping|purchase|buy|checkout|order/, 'shopping-cart'],
    [/product|catalog|inventory|store|discover/, 'package'],
    [/payment|revenue|cost|price|dollar|billion|million|roi|save/, 'dollar-sign'],
    [/brand|loyalty|trust/, 'heart'],
    [/ai|intelligen|automat|robot|agent|agentic|machine learn|ml/, 'brain-circuit'],
    [/data|analytic|report|stat|metric|number|kpi/, 'bar-chart'],
    [/secur|compliance|privacy|gdpr|encrypt|protect/, 'shield'],
    [/integrat|system|connect|api|platform|crm/, 'puzzle-piece'],
    [/cloud|deploy|infrastructure/, 'cloud'],
    [/speed|fast|instant|time|24|real.?time|hour/, 'clock'],
    [/scale|grow|future|evolution|expand/, 'rocket'],
    [/step|process|workflow|implement|phase/, 'gear'],
    [/target|goal|strategy|focus/, 'target'],
    [/customer|user|person|shopper|consumer/, 'user'],
    [/team|staff|agent|employee|people|human/, 'people'],
    [/support|help|service|assist/, 'life-buoy'],
    [/train|learn|education|guide/, 'book'],
    [/warn|risk|abandon|problem|challenge|issue/, 'alert-triangle'],
    [/success|achieve|result|outcome|improve|win/, 'check-circle'],
    [/search|find|discover|explore/, 'search'],
    [/channel|omni|multi|global/, 'globe'],
    [/monitor|screen|display|kiosk/, 'monitor'],
    [/config|setting|customize|personali/, 'sliders'],
  ];
  for (const [pattern, icon] of map) {
    if (pattern.test(lower)) return icon;
  }
  return 'gear';
}

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').substring(0, 50);
}

// ─────────────────────────────────────────────────────────────────────────────
// ARTICLE ANALYSIS
// ─────────────────────────────────────────────────────────────────────────────

function analyzeArticle(title, sections) {
  const fullText = sections.flatMap(s => [s.heading, ...s.content]).join(' ');
  const topic = extractTopic(title);

  return {
    title,
    topic,
    keyPhrase: extractKeyPhrase(title),
    sections,
    fullText,
    patterns: {
      comparison: findComparisonSections(sections),
      process: findProcessSections(sections),
      useCase: findUseCaseSections(sections),
      benefit: findBenefitSections(sections),
      challenge: findChallengeSections(sections),
      evolution: findEvolutionSections(sections),
      architecture: findArchitectureSections(sections),
      checklist: findChecklistSections(sections),
    },
    tableData: extractTableData(sections),
  };
}

function findComparisonSections(sections) {
  return sections.filter(s => {
    if (s.hasTable && s.tables.length >= 3) return true;
    if (/\bvs\.?\b|versus|compared?\b|differ|distinction/i.test(s.heading)) return true;
    return false;
  });
}

function findProcessSections(sections) {
  const results = [];
  for (const s of sections) {
    const h = s.heading.toLowerCase();
    if (/implement|roadmap|getting started|step.?by.?step|framework|deploy/i.test(h)) { results.push(s); continue; }
    if (/^how to\b/i.test(h)) { results.push(s); continue; }
    if (s.subSections.length >= 2) {
      const ordered = s.subSections.filter(sub => /^(phase|step|stage)\s*\d/i.test(sub.heading));
      if (ordered.length >= 2) results.push(s);
    }
  }
  return results;
}

function findUseCaseSections(sections) {
  const results = [];
  for (const s of sections) {
    if (/^(frequently|faq|the bottom line|conclusion|summary|is |does |can |what is )/i.test(s.heading)) continue;
    if (s.subSections.length >= 3) { results.push(s); continue; }
    if (/use case|application|key area|where .+ helps|how .+ transform|how .+ is/i.test(s.heading.toLowerCase())) results.push(s);
  }
  return results;
}

function findBenefitSections(sections) {
  return sections.filter(s => {
    if (/^(is |does |can |what is |how does |frequently)/i.test(s.heading)) return false;
    if (/implement|phase|step|stage|roadmap|getting started/i.test(s.heading)) return false;
    return /benefit|advantage|value proposition|impact|result|outcome|key feature/i.test(s.heading.toLowerCase());
  });
}

function findChallengeSections(sections) {
  return sections.filter(s =>
    /challenge|problem|pain|crisis|gap|issue|risk|watch out|limitation|obstacle|barrier|why.*need|falling short/i.test(s.heading.toLowerCase())
  );
}

function findEvolutionSections(sections) {
  return sections.filter(s => {
    if (/evolution|future|from.*to|what.*next|headed|trajectory|timeline|generation/i.test(s.heading.toLowerCase())) return true;
    const text = [s.heading, ...s.content].join(' ');
    return /rule.?based.*conversational|chatbot.*agentic|basic.*advanced|traditional.*modern/i.test(text);
  });
}

function findArchitectureSections(sections) {
  return sections.filter(s => {
    const text = [s.heading, ...s.content].join(' ');
    return /architect|omnichannel|platform|system design|infrastructure/i.test(s.heading.toLowerCase()) ||
      (/channel/i.test(text) && /voice|chat|messaging|sms|whatsapp/i.test(text) && s.content.length > 2);
  });
}

function findChecklistSections(sections) {
  return sections.filter(s => {
    if (s.lists.length >= 4) return true;
    return /checklist|essentials|must.?have|requirements|best practice|what to watch/i.test(s.heading.toLowerCase());
  });
}

function extractTableData(sections) {
  for (const s of sections) {
    if (!s.hasTable || s.tables.length < 2) continue;
    const rows = s.tables
      .map(r => r.split('|').filter(c => c.trim()).map(c => c.trim()))
      .filter(r => r.length >= 2);
    if (rows.length >= 2) return { heading: s.heading, headers: rows[0], rows: rows.slice(1) };
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// CONCEPT BUILDERS
// Each returns { type, title, heading, keyPhrase, data, sourceSection, layoutHint } or null.
// sourceSection is used for placement instructions.
// ─────────────────────────────────────────────────────────────────────────────

function buildComparisonFromTable(analysis) {
  if (!analysis.tableData || analysis.tableData.rows.length < 3) return null;

  const table = analysis.tableData;
  const headers = table.headers;
  const kp = analysis.keyPhrase;

  const columns = headers.slice(1).map((header, i) => ({
    name: header,
    features: table.rows.map(row => ({
      key: row[0] || '',
      value: row[i + 1] || ''
    })).slice(0, 6)
  }));

  return {
    type: 'comparison',
    title: table.heading,
    heading: table.heading,
    keyPhrase: kp,
    sourceSection: table.heading,
    layoutHint: columns.length > 2 ? 'multi-column matrix' : 'two-column split',
    data: { columns, featureLabel: headers[0] || 'Capability' }
  };
}

function buildProcessRoadmap(analysis) {
  const processSections = analysis.patterns.process;
  if (processSections.length === 0) return null;

  const section = processSections[0];
  const kp = analysis.keyPhrase;
  const topic = analysis.topic;
  let steps = [];

  if (section.subSections.length >= 2) {
    for (const sub of section.subSections) {
      if (/^(phase|step|stage)\s*\d/i.test(sub.heading) ||
          /^(start|define|build|launch|scale|expand|integrate|set|add|deploy|design|measure|choose|test|monitor)/i.test(sub.heading)) {
        const label = synthesizeLabel(sub.heading, 7);
        // Synthesize a clean description, not a raw sentence
        const desc = synthesizeDescription(sub, 55);
        // Also extract key activities for the content table
        const activities = synthesizeBullets(sub, 3);
        steps.push({ label, description: desc, activities });
      }
    }
  }

  if (steps.length < 3 && section.lists.length >= 3) {
    steps = section.lists.slice(0, 8).map(item => {
      const clean = item.split(/[.!?]/)[0].trim();
      return {
        label: clean.length <= 45 ? clean : synthesizeLabel(clean, 7),
        description: '',
        activities: []
      };
    });
  }

  if (steps.length < 3) return null;

  const heading = `How to Implement ${topic.subject}${topic.domain ? ' in ' + topic.domain : ''}`;

  return {
    type: 'process',
    title: heading,
    heading,
    keyPhrase: kp,
    sourceSection: section.heading,
    layoutHint: steps.length <= 4 ? 'horizontal flow' : 'stepped roadmap',
    data: { steps: steps.slice(0, 8) }
  };
}

function buildUseCaseOverview(analysis) {
  const useCaseSections = analysis.patterns.useCase;
  if (useCaseSections.length === 0) return null;

  const kp = analysis.keyPhrase;
  const topic = analysis.topic;
  const parent = useCaseSections[0];
  if (parent.subSections.length < 3) return null;

  const items = parent.subSections.slice(0, 6).map(sub => {
    const title = cleanHeadingToNoun(sub.heading);
    // Synthesize a clean description — not a raw first sentence
    const desc = synthesizeDescription(sub, 60);
    // Extract a key benefit/outcome — pass desc to avoid duplicates
    const outcome = extractOutcome(sub, title, desc);
    return { icon: suggestIcon(sub.heading), title, description: desc, outcome };
  });

  if (items.length < 3) return null;

  const heading = `Key ${topic.subject} Use Cases${topic.domain ? ' in ' + topic.domain : ''}`;

  return {
    type: 'useCase',
    title: heading,
    heading,
    keyPhrase: kp,
    sourceSection: parent.heading,
    layoutHint: items.length <= 4 ? 'feature cards' : 'grid layout',
    data: { centerLabel: topic.subject, items }
  };
}

function buildBeforeAfter(analysis) {
  const kp = analysis.keyPhrase;
  const topic = analysis.topic;
  const text = analysis.fullText;

  const painPatterns = [
    [/abandon\w*/i, 'High abandonment rates'],
    [/wait|hold time|queue/i, 'Long wait times'],
    [/overload|overwhelm|stretch\w* thin/i, 'Overloaded support teams'],
    [/silos?|siloed|disconnect/i, 'Siloed channel experiences'],
    [/manual|legacy|outdated|old/i, 'Legacy manual processes'],
    [/repeat|re-explain/i, 'Customers repeat information'],
    [/slow|delay|lag/i, 'Slow response times'],
    [/generic|one.?size|impersonal/i, 'Generic impersonal interactions'],
    [/expensive|costly|high cost/i, 'High operational costs'],
    [/error|mistake|inconsisten/i, 'Inconsistent service quality'],
    [/frustrat/i, 'Customer frustration'],
    [/limited.*hour|not.*24|business hours/i, 'Limited to business hours'],
    [/burnout|fatigue|turnover/i, 'Staff burnout & turnover'],
    [/friction|barrier/i, 'Friction in customer journey'],
  ];

  const gainPatterns = [
    [/instant|immediate|real.?time/i, 'Instant real-time responses'],
    [/24\/7|around the clock|always.?on/i, '24/7 availability'],
    [/automat\w+/i, 'Automated workflows'],
    [/seamless|unified/i, 'Seamless omnichannel experience'],
    [/personali\w+/i, 'Personalized interactions at scale'],
    [/proactiv/i, 'Proactive customer engagement'],
    [/reduc.*cost|save|roi/i, 'Reduced operational costs'],
    [/context.*preserv|context.*continu|remember/i, 'Full context continuity'],
    [/analytic|insight|data.?driven/i, 'Data-driven customer insights'],
    [/omnichannel|multi.?channel|cross.?channel/i, 'Unified omnichannel support'],
    [/efficien/i, 'Greater operational efficiency'],
    [/convert|conversion/i, 'Higher conversion rates'],
    [/satisfact|loyalty|retain/i, 'Improved customer satisfaction'],
    [/scale|scalab/i, 'Scales without adding headcount'],
  ];

  const before = painPatterns.filter(([p]) => p.test(text)).map(([, l]) => l);
  const after = gainPatterns.filter(([p]) => p.test(text)).map(([, l]) => l);

  if (before.length < 3 || after.length < 3) return null;

  // Find the most relevant source section
  let sourceSection = 'Introduction';
  for (const s of analysis.sections) {
    if (/need|reset|challenge|problem|why/i.test(s.heading)) { sourceSection = s.heading; break; }
  }

  const heading = `Before & After ${topic.subject}${topic.domain ? ' in ' + topic.domain : ''}`;

  return {
    type: 'transformation',
    title: heading,
    heading,
    keyPhrase: kp,
    sourceSection,
    layoutHint: 'split-panel transformation',
    data: {
      beforeLabel: `Without ${topic.subject}`,
      afterLabel: `With ${topic.subject}`,
      before: before.slice(0, 5),
      after: after.slice(0, 5)
    }
  };
}

function buildEvolutionTimeline(analysis) {
  const evoSections = analysis.patterns.evolution;
  if (evoSections.length === 0) return null;

  const section = evoSections[0];
  const kp = analysis.keyPhrase;
  const topic = analysis.topic;
  const text = [section.heading, ...section.content].join(' ');

  // Include domain in heading to keep it context-specific
  const headingText = topic.domain
    ? `The Evolution of ${topic.subject} in ${topic.domain}`
    : `The Evolution of ${topic.subject}`;

  // If we have sub-sections, use those as stages
  if (section.subSections.length >= 2) {
    const stages = section.subSections.slice(0, 5).map((sub, i) => ({
      period: `Stage ${i + 1}`,
      title: synthesizeLabel(sub.heading, 4),
      bullets: synthesizeBullets(sub, 3)
    }));

    return {
      type: 'timeline',
      title: headingText,
      heading: headingText,
      keyPhrase: kp,
      sourceSection: section.heading,
      layoutHint: 'horizontal timeline',
      data: { stages }
    };
  }

  // Try to detect stages from content with year ranges
  const stageData = [
    { pattern: /rule.?based|scripted|basic|first.?gen/i, title: 'Rule-Based Systems' },
    { pattern: /nlp|natural language processing|intent/i, title: 'NLP-Powered Assistants' },
    { pattern: /llm|large language|generative ai|contextual understanding/i, title: 'LLM-Driven AI' },
    { pattern: /agentic|autonomous|multi.?agent/i, title: 'Agentic AI' },
  ];

  const yearRangePattern = /\(?\b(20\d{2})\s*(?:to|–|-|—|and)\s*(20\d{2}|beyond|present)\b\)?/gi;
  let yrMatch;
  const yearRanges = [];
  while ((yrMatch = yearRangePattern.exec(text)) !== null) {
    yearRanges.push({
      start: yrMatch[1],
      end: yrMatch[2] === 'beyond' || yrMatch[2] === 'present' ? '+' : yrMatch[2],
    });
  }

  const matched = stageData.filter(s => s.pattern.test(text));
  if (matched.length < 2) return null;

  const bulletMap = {
    'Rule-Based Systems': ['Rigid scripted responses only', 'No context or learning ability', 'Single-channel FAQ handling'],
    'NLP-Powered Assistants': ['Basic intent understanding', 'Multi-turn conversations', 'Voice and chat support'],
    'LLM-Driven AI': ['Contextual understanding', 'Natural dialogue flow', 'Personalized recommendations'],
    'Agentic AI': ['Autonomous multi-step tasks', 'Proactive customer engagement', 'Cross-channel context continuity'],
  };

  const stages = matched.slice(0, 4).map((s, i) => {
    let period = `Stage ${i + 1}`;
    if (yearRanges.length > i) {
      const yr = yearRanges[i];
      period = yr.end === '+' ? `${yr.start}+` : `${yr.start}–${yr.end}`;
    }
    return { period, title: s.title, bullets: bulletMap[s.title] || ['Key capabilities at this stage'] };
  });

  return {
    type: 'timeline',
    title: headingText,
    heading: headingText,
    keyPhrase: kp,
    sourceSection: section.heading,
    layoutHint: 'horizontal timeline with era cards',
    data: { stages }
  };
}

function buildSystemArchitecture(analysis) {
  const kp = analysis.keyPhrase;
  const topic = analysis.topic;
  const text = analysis.fullText;

  const channelPatterns = [
    [/whatsapp|sms|text message/i, 'WhatsApp & SMS'],
    [/web chat|live chat|chat widget/i, 'Web Chat'],
    [/voice|phone|call|smart speaker/i, 'Voice & Phone'],
    [/email/i, 'Email'],
    [/social media|facebook|instagram|twitter/i, 'Social Media'],
    [/in.?store|kiosk|physical/i, 'In-Store'],
    [/mobile app|app/i, 'Mobile App'],
    [/portal|self.?service/i, 'Self-Service Portal'],
  ];

  const channels = channelPatterns.filter(([p]) => p.test(text)).map(([, name]) => name).slice(0, 5);
  if (channels.length < 2) return null;

  const routePatterns = [
    [/product|discovery|recommend|personali/i, 'Product Discovery'],
    [/cart|abandon|recover/i, 'Cart Recovery'],
    [/order|track|wismo|post.?purchase|return|support/i, 'Order Support'],
    [/voice|commerce|speak/i, 'Voice Commerce'],
    [/onboard|account|sign.?up/i, 'Onboarding'],
    [/billing|payment|invoice/i, 'Billing'],
    [/complaint|escalat|issue/i, 'Issue Resolution'],
    [/loyalty|retention|engage/i, 'Customer Engagement'],
    [/faq|question|inquiry/i, 'FAQ & Inquiries'],
  ];

  const skipPattern = /implement|watch out|headed|bottom line|faq|frequently|evolution|future/i;
  const routes = [];

  for (const s of analysis.sections) {
    if (skipPattern.test(s.heading)) continue;
    for (const [pat, label] of routePatterns) {
      if (pat.test(s.heading) && !routes.includes(label)) { routes.push(label); break; }
    }
    for (const sub of s.subSections) {
      if (skipPattern.test(sub.heading)) continue;
      for (const [pat, label] of routePatterns) {
        if (pat.test(sub.heading) && !routes.includes(label)) { routes.push(label); break; }
      }
    }
  }

  if (routes.length < 2) routes.push('Customer Queries', 'Issue Resolution');

  return {
    type: 'architecture',
    title: `${topic.subject}: Omnichannel Architecture`,
    heading: `${topic.subject}: Omnichannel Architecture`,
    keyPhrase: kp,
    sourceSection: 'Article Overview',
    layoutHint: 'left-to-right pipeline',
    data: {
      channels,
      engine: `${topic.subject} Engine`,
      routes: routes.slice(0, 4),
      resolution: `${topic.domain || 'Customer'} Issue Resolved`
    }
  };
}

function buildChecklist(analysis) {
  const checklistSections = analysis.patterns.checklist;
  if (checklistSections.length === 0) return null;

  const section = checklistSections[0];
  const kp = analysis.keyPhrase;
  const topic = analysis.topic;

  const items = section.lists.slice(0, 8).map(item => {
    const sentences = item.split(/[.!?]/);
    const title = sentences[0].trim();
    const desc = sentences.length > 1 ? sentences[1].trim() : '';
    return {
      title: title.length <= 40 ? title : synthesizeLabel(title, 5),
      description: desc.length > 0 && desc.length <= 60 ? desc : '',
      whyItMatters: ''
    };
  });

  if (items.length < 4) return null;

  return {
    type: 'checklist',
    title: `${topic.subject}: Essential Checklist`,
    heading: `${topic.subject}: Essential Checklist`,
    keyPhrase: kp,
    sourceSection: section.heading,
    layoutHint: 'two-column checklist',
    data: { items }
  };
}

function buildDecisionFramework(analysis) {
  const useCaseSections = analysis.patterns.useCase;
  if (useCaseSections.length === 0) return null;

  const kp = analysis.keyPhrase;
  const topic = analysis.topic;
  const parent = useCaseSections[0];
  if (parent.subSections.length < 3) return null;

  const paths = parent.subSections.slice(0, 4).map(sub => {
    const title = cleanHeadingToNoun(sub.heading);

    // Synthesize clean focus description — use longer limit to avoid heading-only fallback
    const focus = synthesizeDescription(sub, 65);

    // Extract a meaningful outcome — pass focus to avoid duplicates
    const bestFor = extractOutcome(sub, title, focus);

    return { title, focus, bestFor };
  });

  return {
    type: 'decision',
    title: `Where to Start with ${topic.subject}`,
    heading: `Where to Start with ${topic.subject}`,
    keyPhrase: kp,
    sourceSection: parent.heading,
    layoutHint: 'branching flowchart',
    data: { question: 'What is your primary goal?', paths }
  };
}

function buildBenefitsOverview(analysis) {
  const kp = analysis.keyPhrase;
  const topic = analysis.topic;
  const items = [];

  for (const s of analysis.patterns.benefit) {
    if (s.subSections.length >= 2) {
      for (const sub of s.subSections.slice(0, 6)) {
        const title = synthesizeLabel(sub.heading, 4);
        const impactArea = cleanHeadingToNoun(sub.heading);
        const outcome = synthesizeDescription(sub, 55);
        items.push({ icon: suggestIcon(sub.heading), title, impactArea, outcome });
      }
    } else {
      const title = synthesizeLabel(s.heading, 4);
      const outcome = synthesizeDescription(s, 55);
      items.push({ icon: suggestIcon(s.heading), title, impactArea: title, outcome });
    }
  }

  if (items.length < 4) return null;

  let sourceSection = 'Article Overview';
  if (analysis.patterns.benefit.length > 0) sourceSection = analysis.patterns.benefit[0].heading;

  return {
    type: 'overview',
    title: `Key Benefits of ${topic.subject}`,
    heading: `Key Benefits of ${topic.subject}`,
    keyPhrase: kp,
    sourceSection,
    layoutHint: items.length <= 4 ? 'benefit cards' : 'grid layout',
    data: { items: items.slice(0, 6) }
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// NEW CONCEPT BUILDERS — Additional content types
// ─────────────────────────────────────────────────────────────────────────────

function buildDashboard(analysis) {
  const kp = analysis.keyPhrase;
  const topic = analysis.topic;

  // Need at least 4 sections with quantifiable or metric-related content
  const metricSections = analysis.sections.filter(s => {
    const text = [s.heading, ...s.content].join(' ');
    return /\d+%|\$\d|metric|kpi|score|rate|volume|cost|time|resolution|satisfact/i.test(text);
  });

  if (metricSections.length < 2) return null;

  const widgets = [];
  for (const s of metricSections.slice(0, 4)) {
    const title = synthesizeLabel(s.heading, 4);
    const desc = synthesizeDescription(s, 45);
    widgets.push({ title, description: desc, icon: suggestIcon(s.heading) });
  }

  if (widgets.length < 3) return null;

  return {
    type: 'dashboard',
    title: `${topic.subject}: Performance Dashboard`,
    heading: `${topic.subject}: Performance Dashboard`,
    keyPhrase: kp,
    sourceSection: metricSections[0].heading,
    layoutHint: 'dashboard with widget grid',
    data: { widgets, centerLabel: topic.subject }
  };
}

function buildBarChart(analysis) {
  const kp = analysis.keyPhrase;
  const topic = analysis.topic;

  // Look for sections with industry/category breakdowns
  const breakdownSections = analysis.sections.filter(s => {
    const text = [s.heading, ...s.content].join(' ');
    return /industry|sector|breakdown|by (industry|sector|category|channel|type)/i.test(text) ||
      (s.subSections.length >= 3 && /\d+%/.test(text));
  });

  if (breakdownSections.length === 0) return null;

  const section = breakdownSections[0];
  const items = [];

  if (section.subSections.length >= 3) {
    for (const sub of section.subSections.slice(0, 8)) {
      items.push({ label: synthesizeLabel(sub.heading, 4), description: synthesizeDescription(sub, 40) });
    }
  } else if (section.lists.length >= 3) {
    for (const item of section.lists.slice(0, 8)) {
      const clean = item.split(/[.!?]/)[0].trim();
      if (clean.length >= 5 && clean.length <= 50) items.push({ label: clean, description: '' });
    }
  }

  if (items.length < 3) return null;

  return {
    type: 'barChart',
    title: `${topic.subject}: Industry Breakdown`,
    heading: `${topic.subject}: Industry Breakdown`,
    keyPhrase: kp,
    sourceSection: section.heading,
    layoutHint: 'horizontal bar chart',
    data: { items, axisLabel: 'Adoption / Impact' }
  };
}

function buildInvertedPyramid(analysis) {
  const kp = analysis.keyPhrase;
  const topic = analysis.topic;

  // Look for sections with capability tiers or maturity levels
  const tierSections = analysis.sections.filter(s => {
    const text = [s.heading, ...s.content].join(' ');
    return /tier|level|layer|maturity|capabilit|pillar|foundation|advanced|basic/i.test(text);
  });

  // Also try use case sections with 3+ sub-sections (can represent layers)
  const candidates = tierSections.length > 0 ? tierSections : analysis.patterns.useCase;
  if (candidates.length === 0) return null;

  const section = candidates[0];
  if (section.subSections.length < 3) return null;

  const tiers = section.subSections.slice(0, 4).map(sub => ({
    title: synthesizeLabel(sub.heading, 5),
    description: synthesizeDescription(sub, 50)
  }));

  return {
    type: 'invertedPyramid',
    title: `${topic.subject}: Capability Layers`,
    heading: `${topic.subject}: Capability Layers`,
    keyPhrase: kp,
    sourceSection: section.heading,
    layoutHint: 'inverted pyramid tiers',
    data: { tiers }
  };
}

function buildParallelCards(analysis) {
  const kp = analysis.keyPhrase;
  const topic = analysis.topic;

  // Need exactly 3 subsections to form 3-column parallel cards
  const candidates = analysis.sections.filter(s =>
    s.subSections.length >= 3 && s.subSections.length <= 4 &&
    !/^(frequently|faq|the bottom line|conclusion)/i.test(s.heading)
  );

  if (candidates.length === 0) return null;

  const section = candidates[0];
  const cards = section.subSections.slice(0, 3).map((sub, i) => {
    const title = synthesizeLabel(sub.heading, 5);
    const bullets = synthesizeBullets(sub, 4);
    return { title, bullets, icon: suggestIcon(sub.heading) };
  });

  return {
    type: 'parallelCards',
    title: `${topic.subject}: Key Pillars`,
    heading: `${topic.subject}: Key Pillars`,
    keyPhrase: kp,
    sourceSection: section.heading,
    layoutHint: '3-column parallel cards',
    data: { cards }
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// DYNAMIC PROMPT GENERATOR
// Composes a unique layout for each infographic based on content shape.
// ─────────────────────────────────────────────────────────────────────────────

function generateDynamicPrompt(concept, index) {
  const { type, heading, keyPhrase, data } = concept;

  let prompt = PROMPT_PREFIX + '\n\n';
  prompt += `At the top center, add a bold heading: '${heading}'.`;
  if (keyPhrase) prompt += ` Make '${keyPhrase}' use color e31c3d for emphasis.`;
  prompt += '\n\n';

  // Pick a random layout variant for this content type
  const layoutFn = pickRandomLayout(type) || layoutOverview;
  prompt += layoutFn(data, index);

  prompt += '\n\nEnsure the design is professional, balanced, and immediately scannable for an enterprise audience. Maintain consistent spacing, alignment, and icon sizing throughout.';
  return prompt;
}

// ── Layout Composers ──

function layoutComparison(data, idx) {
  const { columns, featureLabel } = data;
  const n = columns.length;

  if (n <= 2) {
    const left = columns[0];
    const right = columns[1];
    return `Create a two-column comparison layout with a subtle vertical divider line in the center.

Left column titled '${left.name}' in bold with a relevant icon. Below, list comparison rows:
${left.features.map(f => `- '${f.key}: ${f.value}'`).join('\n')}

Right column titled '${right.name}' in bold with a relevant icon in e31c3d. Below, list matching rows:
${right.features.map(f => `- '${f.key}: ${f.value}'`).join('\n')}

Ensure both columns are visually balanced with aligned rows. Use small indicators in e31c3d to highlight advantages in the right column. Alternate row backgrounds (white and very subtle fce8ec) for readability.`;
  }

  // Multi-column comparison
  const colDescs = columns.map((col, i) => {
    const features = col.features.map(f => `  - '${f.key}: ${f.value}'`).join('\n');
    return `Column ${i + 1} — '${col.name}':\n${features}`;
  }).join('\n\n');

  return `Create a ${n}-column comparison layout with equal spacing.

Each column is a tall rounded card (white background, thin f5a3b3 border, subtle shadow). The card header has the column name in bold on a fce8ec background strip.

Below the header, list feature rows. Each row shows the ${featureLabel} label in bold and the value in regular text. Use thin f5a3b3 horizontal dividers between rows.

${colDescs}

Add thin curved connecting lines in f5a3b3 between the column headers to show progression from left to right. Include small arrow tips pointing right to indicate evolution.`;
}

function layoutProcess(data, idx) {
  const { steps } = data;
  const n = steps.length;
  const variation = idx % 3;

  const stepList = steps.map((s, i) =>
    `Step ${i + 1}: '${s.label}'${s.description ? `. Below: '${s.description}'` : ''}`
  ).join('\n');

  if (variation === 0 || n <= 3) {
    return `Create a horizontal ${n}-stage process flow connected by bold directional arrows.

Arrange ${n} rounded rectangular cards in a horizontal row with equal spacing. Connect them with curved arrow lines in e31c3d flowing left to right.

Each card has:
- A numbered circle (e31c3d background, white number) at the top
- Bold title text below
- A short description line in regular weight
- White background with thin f5a3b3 border

${stepList}

The connecting arrows should be prominent to emphasize the flow. Overall flow reads naturally left-to-right from foundation to most advanced stage.`;
  }

  if (variation === 1 && n >= 5) {
    return `Create an ascending staircase layout with ${n} steps going from bottom-left to top-right.

Each step is a horizontal bar/card positioned higher than the previous one, creating a clear visual metaphor of ascending maturity.

Each step card has:
- A step number in a small e31c3d circle on the left edge
- Bold title text
- Description text in regular weight below
- White background with thin f5a3b3 border

${stepList}

Connect steps with thin f5a3b3 lines. Bottom-left is Step 1 (foundation), top-right is the final step (most advanced). Add a small badge above the last step: 'Continuous Improvement'.`;
  }

  return `Create a winding S-curve numbered path with ${n} stops.

Draw a smooth, winding path line in f5a3b3 (3px stroke) that snakes across the canvas. Along the path, place ${n} numbered stops.

Each stop has:
- A circle with the step number in e31c3d
- A rounded card (white, thin f5a3b3 border) attached to the circle
- Bold title and short description
Alternate cards above and below the path for visual interest.

${stepList}

The path should feel like a journey — starting on the left and ending on the right.`;
}

function layoutUseCase(data, idx) {
  const { centerLabel, items } = data;
  const n = items.length;
  const variation = idx % 3;

  const itemList = items.map((item, i) =>
    `${i + 1}. ${item.icon} icon in e31c3d. Bold '${item.title}'. Below: '${item.description}'.`
  ).join('\n');

  if (variation === 0 && n <= 6) {
    const rows = n <= 3 ? 1 : 2;
    const cols = Math.ceil(n / rows);
    return `Create a ${rows === 1 ? 'single row' : `${rows}x${cols} grid`} of ${n} feature cards.

Each card is a white rounded rectangle (thin f5a3b3 border, subtle shadow) containing:
- A flat line icon in e31c3d centered at the top
- Bold title text centered below the icon
- One line of description text in regular weight
- A subtle left border accent in e31c3d

${itemList}

Cards should be uniform in size with consistent padding. Keep the design scannable and professional.`;
  }

  if (variation === 1) {
    return `Create a radial hub-and-spoke diagram with a central hub and ${n} surrounding nodes.

CENTER: A prominent rounded rectangle in the center with fce8ec background and thin e31c3d border. Contains bold text: '${centerLabel}'.

SPOKES: ${n} cards arranged evenly around the center, each connected with a thin line in f5a3b3.

Each spoke card contains:
- A small line icon in e31c3d at the top
- Bold title text
- Short description in regular text

${itemList}

Space the spoke cards evenly around the hub. The central hub should be the dominant focal point with capabilities radiating outward.`;
  }

  return `Create ${n} horizontal feature strips stacked vertically.

Each strip is a wide, shallow rounded rectangle spanning most of the canvas width.

Each strip contains (left to right):
- A circular icon badge in e31c3d (flat line icon, white icon color)
- Bold title text next to the icon
- Description text in regular weight, separated by a thin f5a3b3 vertical divider

${itemList}

Alternate strip backgrounds: odd strips are pure white, even strips have very subtle fce8ec tint.`;
}

function layoutTransformation(data, idx) {
  const { beforeLabel, afterLabel, before, after } = data;
  const variation = idx % 2;

  const beforeList = before.map(b => `- '${b}'`).join('\n');
  const afterList = after.map(a => `- '${a}'`).join('\n');

  if (variation === 0) {
    return `Create a horizontal transformation flow with three sections.

LEFT SECTION (30% width): A rounded card with fce8ec background, title '${beforeLabel}' in bold. Below, list pain points with small X icons in e31c3d:
${beforeList}

CENTER (15% width): A large curved arrow in e31c3d flowing from left to right, with a small label 'Transformation'. The arrow should be prominent and visually striking.

RIGHT SECTION (30% width): A rounded card with white background and thin e31c3d border, title '${afterLabel}' in bold. Below, list improvements with small checkmark icons in e31c3d:
${afterList}

The left card should feel 'old/problematic' (muted tone) while the right card feels 'new/improved' (clean, bright).`;
  }

  return `Create a split-panel transformation layout.

Divide the canvas into two halves with a bold vertical divider.

LEFT HALF: Subtle fce8ec background tint. Title '${beforeLabel}' in bold. Below, list these pain points vertically, each with a small alert-triangle icon in e31c3d:
${beforeList}

RIGHT HALF: Pure white background. Title '${afterLabel}' in bold. Below, list improvements, each with a check-circle icon in e31c3d:
${afterList}

CENTER DIVIDER: A bold e31c3d vertical line or a large right-pointing arrow symbolizing the transformation. Items on left and right should roughly align horizontally to create visual before/after pairs.`;
}

function layoutTimeline(data, idx) {
  const { stages } = data;
  const n = stages.length;

  const stageDescs = stages.map((s, i) => {
    const bullets = s.bullets.map(b => `  - ${b}`).join('\n');
    return `Stage ${i + 1}: '${s.period}' — ${s.title}\n${bullets}`;
  }).join('\n\n');

  return `Create a horizontal timeline with ${n} era cards.

Draw a horizontal timeline line in f5a3b3 (3px stroke) running across the middle of the canvas from left to right, with a small arrow at the right end.

Along the line, place ${n} circular milestone markers in e31c3d. From each marker, extend a short vertical line up (odd stages) or down (even stages) to a content card.

Each card is a white rounded rectangle (thin f5a3b3 border) containing:
- Period label (year range) in bold e31c3d at the top
- Stage title in bold black
- 3 bullet points in regular black text

${stageDescs}

The timeline should clearly show progression from left (earliest) to right (most recent/future). The last marker can be slightly larger or have a fce8ec glow to indicate 'current/future'.`;
}

function layoutArchitecture(data, idx) {
  const { channels, engine, routes, resolution } = data;

  const channelList = channels.map((c, i) => `  ${i + 1}. '${c}'`).join('\n');
  const routeList = routes.map((r, i) => `  ${i + 1}. '${r}'`).join('\n');

  return `Create a left-to-right pipeline architecture diagram.

LEFT COLUMN (Input): Stack ${channels.length} channel badges vertically. Each is a rounded pill with a small icon and channel name:
${channelList}

CENTER (Processing): A large central hub box: '${engine}' with fce8ec background, prominent e31c3d left border, and bold title. Draw bundled connector lines from all left badges into this hub.

RIGHT COLUMN (Output): Branch from the hub to ${routes.length} output cards on the right:
${routeList}

FAR RIGHT: A final resolution node: '${resolution}' — clean rounded badge with e31c3d background and white text.

Connect elements with smooth curved lines in f5a3b3. The pipeline should read clearly left-to-right: inputs → processing → routing → resolution.`;
}

function layoutChecklist(data, idx) {
  const { items } = data;
  const half = Math.ceil(items.length / 2);
  const leftItems = items.slice(0, half);
  const rightItems = items.slice(half);

  const leftList = leftItems.map(it =>
    `- Bold '${it.title}' with ${suggestIcon(it.title)} icon in e31c3d.${it.description ? ` Below: '${it.description}'` : ''}`
  ).join('\n');

  const rightList = rightItems.map(it =>
    `- Bold '${it.title}' with ${suggestIcon(it.title)} icon in e31c3d.${it.description ? ` Below: '${it.description}'` : ''}`
  ).join('\n');

  return `Create a two-column checklist layout with ${leftItems.length} items per column.

Left column items, each with a checked checkbox in e31c3d:
${leftList}

Right column items, each with a checked checkbox in e31c3d:
${rightList}

Each item has a bold title with a relevant icon, and a one-line description below in regular weight. Ensure consistent checkbox styling, aligned text blocks, and balanced spacing. The checkmarks should be prominent in e31c3d.`;
}

function layoutDecision(data, idx) {
  const { question, paths } = data;
  const n = paths.length;

  const pathDescs = paths.map((p, i) =>
    `Path ${i + 1}: '${p.title}'\n  Focus: '${p.focus}'\n  Best For: '${p.bestFor}'`
  ).join('\n\n');

  return `Create a branching decision flowchart.

TOP: A diamond shape centered at the top with fce8ec background and thin e31c3d border. Inside: '${question}' in bold text.

From the diamond, draw ${n} curved lines branching downward in f5a3b3, fanning out to ${n} path columns.

Each path is a vertical column containing:
1. A rounded title card (white, f5a3b3 border) with the path name in bold
2. Below: A focus area description in regular text
3. At the bottom: An outcome badge (rounded pill, e31c3d text on fce8ec background) with 'Best For' text

${pathDescs}

The branching lines should curve gracefully. Each path column is equal width with consistent spacing. The overall flow reads: question → choose path → see focus → reach outcome.`;
}

function layoutOverview(data, idx) {
  const { items } = data;
  const n = items.length;
  const rows = n <= 3 ? 1 : 2;
  const cols = Math.ceil(n / rows);

  const itemList = items.map((item, i) =>
    `Card ${i + 1}: ${item.icon} icon in e31c3d. Bold '${item.title}'. Below: '${item.outcome}'.`
  ).join('\n');

  return `Create a ${rows === 1 ? 'horizontal row' : `${rows}x${cols} grid`} of ${n} benefit cards.

Each card is a white rounded rectangle (thin f5a3b3 border, subtle shadow) containing:
- A flat line icon in e31c3d centered at the top
- Bold title text centered below the icon
- Impact description in regular weight

${itemList}

Each card should have a subtle left border accent in e31c3d for visual cohesion. Ensure consistent card sizing, spacing, and alignment. The design should communicate breadth of impact while remaining clean and scannable.`;
}

// ─────────────────────────────────────────────────────────────────────────────
// LAYOUT VARIANTS — Additional visual layouts for each content type
// Each follows the same signature as existing layouts: (data, idx) → prompt string
// ─────────────────────────────────────────────────────────────────────────────

// ── Comparison Variants ──

function layoutComparisonVSBadge(data, idx) {
  const { columns, featureLabel } = data;
  if (columns.length < 2) return layoutComparison(data, idx);
  const left = columns[0];
  const right = columns[1];

  return `Create an asymmetric VS comparison layout.

LEFT SIDE (40% width): A light gray-tinted rounded card with '${left.name}' as the title in bold black. Below, list attributes in regular text:
${left.features.map(f => `- '${f.key}: ${f.value}'`).join('\n')}

CENTER: A bold circular VS badge (e31c3d background, white text 'VS') positioned at the junction of both sides. The badge should be prominent and three-dimensional with a subtle shadow.

RIGHT SIDE (55% width): A larger card with a thin e31c3d left border accent and white background. '${right.name}' as the title in bold with e31c3d color. Below, list attributes with small check icons in e31c3d:
${right.features.map(f => `- '${f.key}: ${f.value}'`).join('\n')}

The right side should be visually dominant — slightly larger, cleaner, with the e31c3d accents making it feel like the recommended option. The left side should feel neutral/muted in comparison.`;
}

function layoutComparisonDualFlow(data, idx) {
  const { columns, featureLabel } = data;
  if (columns.length < 2) return layoutComparison(data, idx);
  const left = columns[0];
  const right = columns[1];

  return `Create a dual-column flow comparison with decision branching.

TOP CENTER: A rounded rectangle with fce8ec background containing the question '${featureLabel}: Which Approach?' in bold.

From this box, draw two curved branching lines in f5a3b3 — one going left, one going right.

LEFT BRANCH — '${left.name}':
Draw a vertical flow of small connected cards, each showing one attribute. Connect cards with thin downward arrows in f5a3b3:
${left.features.map(f => `- Card: '${f.key}' → '${f.value}'`).join('\n')}

RIGHT BRANCH — '${right.name}':
Same vertical flow structure but with e31c3d left border accents on each card:
${right.features.map(f => `- Card: '${f.key}' → '${f.value}'`).join('\n')}

At the bottom of each branch, place a conclusion badge. Left: neutral gray pill. Right: e31c3d pill with white text. The dual-flow should read like a decision tree — question at top, two paths, conclusions at bottom.`;
}

function layoutComparisonTable(data, idx) {
  const { columns, featureLabel } = data;

  const headerRow = columns.map(c => c.name);
  const features = columns[0].features;

  return `Create a clean data table comparison layout.

Design a professional table with ${columns.length + 1} columns and ${features.length + 1} rows (including header).

TABLE HEADER ROW: Dark background (000000) with white text. Columns: '${featureLabel}', ${headerRow.map(h => `'${h}'`).join(', ')}.

DATA ROWS: Alternate between white and very light fce8ec backgrounds for readability. Each row shows:
${features.map((f, i) => `Row ${i + 1}: '${f.key}' | ${columns.map(col => `'${col.features[i] ? col.features[i].value : '—'}'`).join(' | ')}`).join('\n')}

The last column header should be highlighted in e31c3d background with white text to emphasize it as the recommended option. Use thin f5a3b3 borders between cells. Rounded corners (12px) on the outer table edges. The overall feel should be a clean, scannable data comparison.`;
}

// ── Process Variants ──

function layoutProcessSnakeGrid(data, idx) {
  const { steps } = data;
  const n = steps.length;
  const cols = 3;
  const rows = Math.ceil(n / cols);

  const stepList = steps.map((s, i) =>
    `Card ${i + 1}: Number '${String(i + 1).padStart(2, '0')}' in e31c3d. Bold '${s.label}'.${s.description ? ` Below: '${s.description}'` : ''}`
  ).join('\n');

  return `Create a ${rows}x${cols} grid of numbered cards with a snake-flow path connecting them.

Arrange ${n} rounded white cards in a grid (${rows} rows, ${cols} columns). Cards flow left-to-right on odd rows and right-to-left on even rows, creating a snake/boustrophedon reading pattern.

Draw a bold curved path line in e31c3d (3px stroke) that connects cards in snake order. The path should have smooth curved turns at row ends (like a U-turn). Place small circular arrow indicators at the turns.

Each card has:
- A large step number in e31c3d (top-left corner, bold)
- Bold title text below the number
- Short description in regular weight
- White background with thin f5a3b3 border and subtle shadow
- Rounded corners (12px)

${stepList}

The first card should have a small green 'Start' badge. The last card should have a small e31c3d 'Complete' badge. The snake path creates a clear visual journey through all steps.`;
}

function layoutProcessZigzag(data, idx) {
  const { steps } = data;
  const n = steps.length;

  const stepList = steps.map((s, i) =>
    `Step ${i + 1} (${i % 2 === 0 ? 'RIGHT' : 'LEFT'} side): '${s.label}'${s.description ? `. '${s.description}'` : ''}`
  ).join('\n');

  return `Create an alternating zigzag vertical flow with ${n} steps.

Draw a vertical center line in f5a3b3 (2px stroke) running from top to bottom. Steps alternate between left and right sides of this center line.

Odd steps (1, 3, 5...) appear as cards on the RIGHT side. Even steps (2, 4, 6...) appear on the LEFT side.

Each step has:
- A circular numbered badge on the center line (e31c3d background, white number)
- A horizontal connector line from the badge to the card
- A rounded card (white, f5a3b3 border) with bold title and description
- Cards on the right have a left border accent in e31c3d
- Cards on the left have a right border accent in e31c3d

${stepList}

The zigzag creates visual rhythm. Connect badges vertically along the center line. Add a small arrow at the bottom of the center line pointing down to indicate progression.`;
}

function layoutProcessStairStep(data, idx) {
  const { steps } = data;
  const n = steps.length;

  const stepList = steps.map((s, i) =>
    `Step ${i + 1}: '${s.label}'${s.description ? `. '${s.description}'` : ''}`
  ).join('\n');

  return `Create a diagonal stair-step progression with ${n} steps ascending from bottom-left to top-right.

Each step is a horizontal bar/card positioned progressively higher and to the right, creating a clear ascending staircase visual metaphor.

Step cards alternate colors:
- Odd steps: e31c3d background with white text
- Even steps: 000000 background with white text

Each card contains:
- Step number and bold title on the same line
- Short description below in lighter weight
- Rounded corners (12px)
- Cards slightly overlap (stacked effect) to show progression

${stepList}

The staircase should ascend from bottom-left corner to top-right corner. Add a subtle upward arrow at the top-right to indicate growth/progress. The overlapping card edges create a sense of building upon previous steps.`;
}

function layoutProcessCircular(data, idx) {
  const { steps } = data;
  const n = steps.length;

  const stepList = steps.map((s, i) =>
    `Position ${i + 1}: '${s.label}'${s.description ? `. '${s.description}'` : ''}`
  ).join('\n');

  return `Create a circular process flow with ${n} steps arranged clockwise around the perimeter.

Arrange ${n} cards in a circular pattern. Draw a bold circular path line in e31c3d (3px) connecting all cards clockwise, with small directional arrows on the path between cards.

Each card is positioned at evenly spaced points around the circle:
- Small e31c3d circle with white step number at the connection point on the path
- White rounded card (f5a3b3 border) extending outward from the circle
- Bold title and short description inside the card
- Rounded corners (12px)

${stepList}

The circular layout emphasizes that this is an iterative, continuous process. The path line should be prominent with clear directional flow. Place a small 'Continuous Improvement' label in the center of the circle in e31c3d text.`;
}

// ── Use Case Variants ──

function layoutUseCaseIconGrid(data, idx) {
  const { centerLabel, items } = data;
  const n = items.length;
  const cols = n <= 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);

  const itemList = items.map((item, i) =>
    `Cell ${i + 1}: ${item.icon} icon. Label: '${item.title}'`
  ).join('\n');

  return `Create a uniform ${rows}x${cols} icon grid layout with ${n} items.

Each cell is a square-ish card (equal width and height) containing:
- A large circular icon badge at the top (fce8ec background circle with ${items[0].icon} style flat icon in e31c3d, 2px stroke)
- Bold label text centered below the icon
- White card background with thin f5a3b3 border
- Rounded corners (16px)
- Subtle shadow (2px blur, 5% opacity)

${itemList}

All cards must be exactly the same size. Equal horizontal and vertical gaps between cards. The grid should be centered on the canvas with generous margins. No descriptions — just icon + label for maximum scannability. This is a catalog/index style layout.`;
}

function layoutUseCaseScatteredBadges(data, idx) {
  const { centerLabel, items } = data;
  const n = Math.min(items.length, 5);

  const itemList = items.slice(0, n).map((item, i) =>
    `Badge ${i + 1}: Number '${String(i + 1).padStart(2, '0')}'. Title: '${item.title}'. Description: '${item.description}'`
  ).join('\n');

  return `Create a scattered numbered badge layout with ${n} items positioned dynamically across the canvas.

Each item is a 3D pill-shaped badge with:
- A bold circular number badge (e31c3d background, white number) on the left
- Bold title text next to the number
- Short description text below in regular weight
- Subtle shadow creating a floating 3D effect
- White background with rounded pill shape

${itemList}

Position badges at irregular but balanced locations across the canvas — NOT in a rigid grid. Stagger vertical positions to create dynamic visual rhythm. Some badges slightly higher, some lower, with varied horizontal spacing. The overall composition should feel organic and visually interesting while remaining readable and professional.`;
}

// ── Transformation Variants ──

function layoutTransformationSplitResults(data, idx) {
  const { beforeLabel, afterLabel, before, after } = data;

  const beforeList = before.map(b => `- '${b}'`).join('\n');
  const afterList = after.map(a => `- '${a}'`).join('\n');

  return `Create a split-screen layout with results panels below each side.

TOP ROW (60% height):
LEFT HALF: Light fce8ec background tint. Title '${beforeLabel}' in bold. Icon illustrations showing pain scenarios. Below, list pain points with small X icons in muted gray:
${beforeList}

RIGHT HALF: White background with thin e31c3d top border. Title '${afterLabel}' in bold e31c3d. Below, list improvements with small check icons in e31c3d:
${afterList}

A bold vertical divider line (e31c3d) separates left and right halves.

BOTTOM ROW (35% height): Two 'Results' boxes side by side.
LEFT result box: Gray border, text 'Legacy Outcomes' — brief negative summary.
RIGHT result box: e31c3d border, text 'Transformed Outcomes' — brief positive summary with key metrics.

The before side should feel visually muted; the after side should feel clean and energized with e31c3d accents.`;
}

function layoutTransformationRadialShift(data, idx) {
  const { beforeLabel, afterLabel, before, after } = data;

  const beforeList = before.map(b => `- '${b}'`).join('\n');
  const afterList = after.map(a => `- '${a}'`).join('\n');

  return `Create a transformation layout showing a linear process becoming a radial hub.

LEFT SECTION (40%): Title '${beforeLabel}' in bold. Show a rigid vertical sequential flow — plain rectangular boxes stacked vertically with straight downward arrows. Each box contains one pain point in gray text. Muted, rigid, old-fashioned feel:
${beforeList}

CENTER (15%): A large bold curved transformation arrow in e31c3d flowing from left section to right section. The arrow should be prominent with a gradient from muted to vibrant.

RIGHT SECTION (40%): Title '${afterLabel}' in bold e31c3d. Show a radial hub-and-spoke layout — a central circle labeled 'AI Engine' with improvement items radiating outward as connected nodes. Each node is a small rounded card with a check icon:
${afterList}

The visual contrast between rigid linear (before) and dynamic radial (after) reinforces the transformation message. The right side should feel modern, connected, and intelligent.`;
}

// ── Timeline Variants ──

function layoutTimelineChevronPipeline(data, idx) {
  const { stages } = data;
  const n = stages.length;

  const stageDescs = stages.map((s, i) => {
    const bullets = s.bullets.map(b => `  - ${b}`).join('\n');
    return `Segment ${i + 1}: '${s.period}' — ${s.title}\n${bullets}`;
  }).join('\n\n');

  return `Create a horizontal segment pipeline with ${n} chevron-shaped segments.

Arrange ${n} chevron/arrow-shaped segments in a horizontal row. Each segment has a pointed right edge that overlaps with the flat left edge of the next segment, creating a continuous pipeline flow.

Alternate segment colors:
- Odd segments: e31c3d background with white text
- Even segments: fce8ec background with black text

Each segment contains:
- Period label (bold) at the top
- Stage title below
- 2-3 bullet points in smaller text

${stageDescs}

The chevron shapes create natural directional flow from left to right. The last segment should have a larger, more prominent arrow tip. Ensure text is readable against both background colors. Segments should be touching/overlapping at the chevron points — no gaps.`;
}

function layoutTimelinePersonaBookends(data, idx) {
  const { stages } = data;
  const n = stages.length;

  const stageDescs = stages.map((s, i) =>
    `Box ${i + 1}: '${s.title}' — ${s.bullets.join(', ')}`
  ).join('\n');

  return `Create a horizontal process pipeline with persona bookends on each end.

FAR LEFT: A circular user avatar icon with a speech bubble containing 'Request' — representing the customer initiating the journey.

MIDDLE: ${n} rounded rectangular process boxes in a horizontal row, connected by thin arrow lines in e31c3d flowing left to right. Each box has:
- Bold title text
- 2-3 capability bullets in regular text
- White background with thin f5a3b3 border
- Small numbered circle (e31c3d) at the top-left corner

${stageDescs}

FAR RIGHT: A circular avatar icon with a checkmark badge, representing the resolved/satisfied customer.

Black connector dots between each process box. The layout reads as a customer journey from request to resolution. Arrows flow naturally left to right. The persona bookends humanize the technical process.`;
}

// ── Architecture Variants ──

function layoutArchitectureFlowchartTree(data, idx) {
  const { channels, engine, routes, resolution } = data;

  const channelList = channels.map((c, i) => `  ${i + 1}. '${c}'`).join('\n');
  const routeList = routes.map((r, i) => `  ${i + 1}. '${r}'`).join('\n');

  return `Create a top-down flowchart tree diagram.

TOP ROW: A single rounded box centered at the top: 'Customer Input Received' (fce8ec background, e31c3d border).

SECOND ROW: From the top box, draw ${channels.length} curved lines branching downward to ${channels.length} parallel channel cards:
${channelList}
Each channel card has a relevant icon and label. White background, f5a3b3 border.

THIRD ROW: All channel cards converge (curved lines in f5a3b3) into a central processing box: '${engine}' (e31c3d left border accent, bold title, fce8ec background).

FOURTH ROW: From the engine, branch out to ${routes.length} outcome cards:
${routeList}

BOTTOM: Three resolution badges in a row: 'Resolved Automatically' (green pill), 'Escalated to Agent' (amber pill), '${resolution}' (e31c3d pill with white text).

Curved connector lines throughout. The tree should flow clearly top-to-bottom: input → channels → processing → routing → resolution.`;
}

function layoutArchitectureConvergenceFlow(data, idx) {
  const { channels, engine, routes, resolution } = data;

  const channelList = channels.map((c, i) => `  ${i + 1}. '${c}'`).join('\n');
  const routeList = routes.map((r, i) => `  ${i + 1}. '${r}'`).join('\n');

  return `Create a data convergence flow diagram with inputs converging to a central hub then fanning out.

LEFT COLUMN (Input Sources): Stack ${channels.length} source badges vertically, each with a small icon and label:
${channelList}
Each badge is a rounded pill with light fce8ec background.

Draw ${channels.length} curved flowing lines from all left badges converging toward the center. Lines should bundle together as they approach the center, creating a funnel effect.

CENTER HUB: A large prominent rounded rectangle: '${engine}'. Bold title on fce8ec background with e31c3d border. This is the visual focal point — make it larger than the input/output elements.

RIGHT COLUMN (Outputs): From the hub, fan out ${routes.length} curved lines to output cards:
${routeList}
Each output card has a white background with e31c3d left border accent.

FAR RIGHT: Final resolution badge: '${resolution}' in e31c3d rounded pill with white text.

The flow reads: many inputs → converge → process → fan out → resolve. The convergence/divergence pattern should be visually striking.`;
}

function layoutArchitectureLayeredZones(data, idx) {
  const { channels, engine, routes, resolution } = data;

  const channelList = channels.map(c => `'${c}'`).join(', ');
  const routeList = routes.map(r => `'${r}'`).join(', ');

  return `Create a three-tier layered zone architecture diagram.

TIER 1 — INPUT LAYER (top): A horizontal row of circular icons with labels below, representing input channels: ${channelList}. Each icon sits on a very light fce8ec background strip that spans the full width. Label this tier 'Customer Channels' on the left.

TIER 2 — PROCESSING LAYER (middle): A series of stacked horizontal cards representing processing stages. Each card spans the full width with a bold e31c3d title on the left and description on the right:
- Card 1: 'Perception' — Gather data from channels and interactions
- Card 2: 'Reasoning' — Analyze context and deliver solutions
- Card 3: 'Action' — Execute tasks and automate workflows
- Card 4: 'Improvement' — Learn from interactions continuously

Label this tier '${engine}' on the left. Cards have white backgrounds with thin f5a3b3 borders.

TIER 3 — OUTPUT LAYER (bottom): A grid of rounded tag/pill elements representing output use cases: ${routeList}. Each pill has a thin e31c3d border on white background. Label this tier 'Use Cases' on the left.

Clear horizontal dividers separate each tier. The layout reads top-to-bottom: channels → processing → outputs.`;
}

// ── Benefits/Overview Variants ──

function layoutOverviewHubSpoke(data, idx) {
  const { items } = data;
  const n = items.length;

  const itemList = items.map((item, i) =>
    `Node ${i + 1}: ${item.icon} icon. Bold '${item.title}'. Below: '${item.outcome}'.`
  ).join('\n');

  return `Create a radial hub-and-spoke benefits diagram.

CENTER: A large circular badge with 'BENEFITS' text in bold (fce8ec background, e31c3d border). This is the focal point.

SPOKES: ${n} benefit nodes arranged in a balanced circle around the center. Each node is connected to the center by a flowing curved line in f5a3b3 (2px stroke).

Each node has:
- A circular icon badge (e31c3d icon on white background with f5a3b3 border)
- Bold title text extending outward from the icon
- One line of description text below in regular weight

${itemList}

Space nodes evenly around the hub (${Math.round(360/n)}° apart). Lines from center should curve gracefully — not straight. The overall shape should feel balanced and symmetrical. Each spoke line has a small circular dot where it meets the center hub.`;
}

function layoutOverviewConcentricCircles(data, idx) {
  const { items } = data;
  const n = items.length;

  const itemList = items.map((item, i) =>
    `Position ${i + 1}: ${item.icon} icon. '${item.title}'`
  ).join('\n');

  return `Create a concentric circles/orbital layout with ${n} items.

Draw 2-3 concentric circular rings (thin f5a3b3 lines) centered on the canvas. In the very center, place a prominent circular badge with the main topic label in bold (e31c3d text).

Position ${n} items at evenly spaced points along the rings:
- Inner ring: 2-3 core items (most important)
- Outer ring: remaining items

Each item is shown as:
- A small circular icon in e31c3d positioned ON the ring line
- A text label extending outward with bold title
- Connected to the ring with a small radial line

${itemList}

The orbital/atomic structure suggests all benefits revolve around and support the central concept. Items on the inner ring should appear slightly larger. Use very subtle fce8ec fills in the ring areas for depth.`;
}

function layoutOverviewStatCards(data, idx) {
  const { items } = data;
  const n = Math.min(items.length, 4);

  const itemList = items.slice(0, n).map((item, i) =>
    `Card ${i + 1}: Large stat text related to '${item.title}'. Description: '${item.outcome}'.`
  ).join('\n');

  return `Create a ${n <= 2 ? '1x' + n : '2x' + Math.ceil(n/2)} grid of statistic-focused cards.

Each card has an asymmetric internal layout:
- LEFT SIDE (40%): A very large bold number/percentage in e31c3d (font size 48-60pt). This dominates the card visually.
- RIGHT SIDE (60%): Bold title text in black, with description text below in regular weight.

${itemList}

Cards have white backgrounds with very subtle fce8ec tint, thin f5a3b3 border, rounded corners (16px). The large statistics should be the first thing the eye catches — they create visual anchors that draw readers in. Consistent card sizing with equal gaps. Professional, data-forward design.`;
}

// ── Checklist Variant ──

function layoutChecklistBracketFlow(data, idx) {
  const { items } = data;
  const half = Math.ceil(items.length / 2);
  const leftItems = items.slice(0, half);
  const rightItems = items.slice(half);

  const leftList = leftItems.map(it => `- '${it.title}'`).join('\n');
  const rightList = rightItems.map(it => `- '${it.title}'`).join('\n');

  return `Create a paired bracket flow layout connecting related checklist items.

LEFT COLUMN: ${leftItems.length} items stacked vertically, each with:
- A pink header bar (fce8ec background) with bold item title
- Short description text below in white card body
${leftList}

RIGHT COLUMN: ${rightItems.length} items stacked vertically with same card structure:
${rightList}

CONNECTORS: Draw flowing curved bracket-like connectors in f5a3b3 linking related left and right items. The brackets should curve outward (convex) creating organic visual relationships between complementary items.

Each card has rounded corners (12px), thin f5a3b3 border. The curved brackets make this feel like a connected system rather than just a flat list. Space cards evenly with consistent gaps.`;
}

// ── Decision Variant ──

function layoutDecisionTree(data, idx) {
  const { question, paths } = data;
  const n = paths.length;

  const pathDescs = paths.map((p, i) =>
    `Branch ${i + 1}: '${p.title}' — '${p.focus}'`
  ).join('\n');

  return `Create a decision tree with an apex question branching to ${n} conclusions.

TOP: A large rounded rectangle at the top center (fce8ec background, e31c3d border). Contains: '${question}' in bold text. This is the starting point.

From the apex box, draw ${n} curved organic branching lines in f5a3b3, spreading downward in a fan shape.

MIDDLE: Along each branch line, place a small diamond-shaped decision indicator in e31c3d.

BOTTOM: ${n} conclusion boxes at the bottom, spaced evenly:
${pathDescs}

Each conclusion box has:
- Bold title in e31c3d at the top
- Focus description in regular text below
- 'Best For' badge at the bottom (e31c3d pill with white text): '${paths.map(p => p.bestFor).join("', '")}'
- White background with rounded corners and thin f5a3b3 border

The branching lines should curve organically (not straight). The overall shape is an inverted triangle — one question at top, multiple answers at bottom. Decision diamonds add visual checkpoints along each branch.`;
}

// ── New Content Type Layouts ──

function layoutDashboard(data, idx) {
  const { widgets, centerLabel } = data;
  const n = widgets.length;

  const widgetDescs = widgets.map((w, i) =>
    `Widget ${i + 1}: ${w.icon} icon. Title: '${w.title}'. Value/description: '${w.description}'.`
  ).join('\n');

  return `Create a dashboard-style layout with a metrics header and widget grid.

TOP BAR: A horizontal metrics strip spanning the full width with fce8ec background. Contains ${Math.min(n, 3)} key metric cards side by side, each showing a large bold number and a label below. Thin f5a3b3 dividers between metrics.

LEFT SIDEBAR (optional narrow strip): A thin vertical navigation bar with ${n} small icon buttons stacked vertically in e31c3d. This creates the dashboard app feel.

MAIN AREA: A 2x2 grid of widget cards below the metrics bar:
${widgetDescs}

Each widget card has:
- White background with thin f5a3b3 border and rounded corners (12px)
- Bold title at the top with a small ${widgets[0].icon} icon in e31c3d
- A data visualization placeholder (bar chart, gauge, or line sparkline suggested by dashes/lines)
- Clean, minimal design

The overall layout should feel like a modern analytics dashboard — clean, data-forward, professional SaaS aesthetic. Subtle shadows on cards.`;
}

function layoutBarChart(data, idx) {
  const { items, axisLabel } = data;
  const n = items.length;

  const barDescs = items.map((item, i) =>
    `Bar ${i + 1}: Label '${item.label}'${item.description ? ` — ${item.description}` : ''}`
  ).join('\n');

  return `Create a horizontal bar chart infographic with ${n} bars.

LEFT AXIS: ${n} category labels stacked vertically, left-aligned in bold black text. Each label is positioned at the vertical center of its corresponding bar.

BARS: Horizontal bars extending rightward from the labels. Bars use a gradient from e31c3d (left) to f5a3b3 (right). Bar lengths should vary to suggest different values (longest at top, varying below). Each bar has a white numeric value overlaid near the right end.

${barDescs}

BOTTOM: A horizontal axis line with a label: '${axisLabel}'.

Bars should have rounded right ends (12px radius). Equal vertical spacing between bars. Add subtle decorative curved shapes in fce8ec at the top-right and bottom-left corners for visual interest. The chart should feel clean and data-driven.`;
}

function layoutInvertedPyramid(data, idx) {
  const { tiers } = data;
  const n = tiers.length;

  const tierDescs = tiers.map((t, i) =>
    `Tier ${i + 1} (${i === 0 ? 'widest' : i === n - 1 ? 'narrowest' : 'middle'}): '${t.title}' — '${t.description}'`
  ).join('\n');

  return `Create an inverted pyramid/trapezoid diagram with ${n} tiers stacked vertically.

Stack ${n} horizontal trapezoid shapes, each narrower than the one above it, creating an inverted pyramid. The widest tier is at the top, the narrowest at the bottom.

Alternate tier colors:
- Odd tiers (1, 3): e31c3d background with white text
- Even tiers (2, 4): 000000 background with white text

Each tier contains:
- Bold title text centered
- Short description text below in lighter weight

${tierDescs}

Tiers should touch/slightly overlap vertically. Right-side aligned description panels in white cards can extend from each tier for longer text. The overall shape creates a visual funnel suggesting refinement from broad capabilities to specific outcomes. Rounded corners on the outermost edges only.`;
}

function layoutParallelCards(data, idx) {
  const { cards } = data;
  const n = cards.length;
  const colors = ['e31c3d', '000000', 'e31c3d'];

  const cardDescs = cards.map((c, i) => {
    const bullets = c.bullets.map(b => `  - ${b}`).join('\n');
    return `Card ${i + 1} (${colors[i] || 'e31c3d'} header): '${c.title}'\n${bullets}`;
  }).join('\n\n');

  return `Create ${n} parallel vertical cards side by side, each representing a distinct pillar.

Arrange ${n} tall rounded rectangle cards in a horizontal row with equal spacing.

Each card has:
- A colored header band at the top with the pillar icon and title in white text. Card colors: ${cards.map((c, i) => `Card ${i + 1}: ${colors[i] || 'e31c3d'}`).join(', ')}
- White body below with a bulleted feature list in black text
- Thin f5a3b3 border on the body portion
- Rounded corners (16px) on the overall card
- Subtle shadow

${cardDescs}

Cards should be exactly the same height and width. The color-differentiated headers immediately distinguish each pillar. Equal padding inside cards. Professional, modular appearance.`;
}

// ─────────────────────────────────────────────────────────────────────────────
// LAYOUT VARIANTS REGISTRY
// Maps each content type to an array of layout functions for random selection
// ─────────────────────────────────────────────────────────────────────────────

const LAYOUT_VARIANTS = {
  comparison: [layoutComparison, layoutComparisonVSBadge, layoutComparisonDualFlow, layoutComparisonTable],
  process: [layoutProcess, layoutProcessSnakeGrid, layoutProcessZigzag, layoutProcessStairStep, layoutProcessCircular],
  useCase: [layoutUseCase, layoutUseCaseIconGrid, layoutUseCaseScatteredBadges],
  transformation: [layoutTransformation, layoutTransformationSplitResults, layoutTransformationRadialShift],
  timeline: [layoutTimeline, layoutTimelineChevronPipeline, layoutTimelinePersonaBookends],
  architecture: [layoutArchitecture, layoutArchitectureFlowchartTree, layoutArchitectureConvergenceFlow, layoutArchitectureLayeredZones],
  checklist: [layoutChecklist, layoutChecklistBracketFlow],
  decision: [layoutDecision, layoutDecisionTree],
  overview: [layoutOverview, layoutOverviewHubSpoke, layoutOverviewConcentricCircles, layoutOverviewStatCards],
  dashboard: [layoutDashboard],
  barChart: [layoutBarChart],
  invertedPyramid: [layoutInvertedPyramid],
  parallelCards: [layoutParallelCards],
};

/**
 * Pick a random layout variant for a given content type.
 */
function pickRandomLayout(type) {
  const variants = LAYOUT_VARIANTS[type];
  if (!variants || variants.length === 0) return null;
  const idx = Math.floor(Math.random() * variants.length);
  return variants[idx];
}

// ─────────────────────────────────────────────────────────────────────────────
// CONTENT TABLE GENERATORS
// Each produces a markdown table specific to the infographic type.
// ─────────────────────────────────────────────────────────────────────────────

function generateContentTable(type, data) {
  switch (type) {
    case 'comparison': return contentTableComparison(data);
    case 'process': return contentTableProcess(data);
    case 'useCase': return contentTableUseCase(data);
    case 'transformation': return contentTableTransformation(data);
    case 'timeline': return contentTableTimeline(data);
    case 'architecture': return contentTableArchitecture(data);
    case 'checklist': return contentTableChecklist(data);
    case 'decision': return contentTableDecision(data);
    case 'overview': return contentTableOverview(data);
    case 'dashboard': return contentTableDashboard(data);
    case 'barChart': return contentTableBarChart(data);
    case 'invertedPyramid': return contentTableInvertedPyramid(data);
    case 'parallelCards': return contentTableParallelCards(data);
    default: return '';
  }
}

function contentTableComparison(data) {
  const { columns, featureLabel } = data;
  const headers = [featureLabel, ...columns.map(c => c.name)];
  const separator = headers.map(() => '---');

  // Get all feature keys from first column
  const features = columns[0].features;
  const rows = features.map((f, i) => {
    const values = columns.map(col => col.features[i] ? col.features[i].value : '—');
    return [f.key, ...values];
  });

  const lines = [];
  lines.push(`| ${headers.join(' | ')} |`);
  lines.push(`| ${separator.join(' | ')} |`);
  rows.forEach(row => lines.push(`| ${row.join(' | ')} |`));
  return lines.join('\n');
}

function contentTableProcess(data) {
  const { steps } = data;
  const lines = [];
  lines.push('| Step | Phase | Description |');
  lines.push('|------|-------|-------------|');
  steps.forEach((s, i) => {
    lines.push(`| ${i + 1} | ${s.label} | ${s.description || '—'} |`);
  });
  return lines.join('\n');
}

function contentTableUseCase(data) {
  const { items } = data;
  const lines = [];
  lines.push('| Use Case | Description | Key Benefit |');
  lines.push('|----------|-------------|-------------|');
  items.forEach(item => {
    lines.push(`| ${item.title} | ${fixAcronyms(item.description)} | ${fixAcronyms(item.outcome) || '—'} |`);
  });
  return lines.join('\n');
}

function contentTableTransformation(data) {
  const { beforeLabel, afterLabel, before, after } = data;
  const maxRows = Math.max(before.length, after.length);
  const lines = [];
  lines.push(`| ${beforeLabel} | ${afterLabel} |`);
  lines.push('|---|---|');
  for (let i = 0; i < maxRows; i++) {
    lines.push(`| ${before[i] || '—'} | ${after[i] || '—'} |`);
  }
  return lines.join('\n');
}

function contentTableTimeline(data) {
  const { stages } = data;
  const lines = [];
  lines.push('| Period | Stage | Key Capabilities |');
  lines.push('|--------|-------|------------------|');
  stages.forEach(s => {
    lines.push(`| ${s.period} | ${s.title} | ${s.bullets.join(', ')} |`);
  });
  return lines.join('\n');
}

function contentTableArchitecture(data) {
  const { channels, engine, routes, resolution } = data;
  const lines = [];
  lines.push('| Component | Role |');
  lines.push('|-----------|------|');
  channels.forEach(c => lines.push(`| ${c} | Input Channel |`));
  lines.push(`| ${engine} | Central Processing |`);
  routes.forEach(r => lines.push(`| ${r} | Output Route |`));
  lines.push(`| ${resolution} | Final Resolution |`);
  return lines.join('\n');
}

function contentTableChecklist(data) {
  const { items } = data;
  const lines = [];
  lines.push('| Item | Description |');
  lines.push('|------|-------------|');
  items.forEach(item => {
    lines.push(`| ${item.title} | ${item.description || '—'} |`);
  });
  return lines.join('\n');
}

function contentTableDecision(data) {
  const { paths } = data;
  const lines = [];
  lines.push('| Path | Focus Area | Best For |');
  lines.push('|------|------------|----------|');
  paths.forEach(p => {
    lines.push(`| ${p.title} | ${fixAcronyms(p.focus)} | ${fixAcronyms(p.bestFor)} |`);
  });
  return lines.join('\n');
}

function contentTableOverview(data) {
  const { items } = data;
  const lines = [];
  lines.push('| Benefit | Impact Area | Key Outcome |');
  lines.push('|---------|-------------|-------------|');
  items.forEach(item => {
    lines.push(`| ${item.title} | ${item.impactArea || item.title} | ${fixAcronyms(item.outcome)} |`);
  });
  return lines.join('\n');
}

function contentTableDashboard(data) {
  const { widgets } = data;
  const lines = [];
  lines.push('| Widget | Metric/Focus | Icon |');
  lines.push('|--------|-------------|------|');
  widgets.forEach(w => {
    lines.push(`| ${w.title} | ${w.description} | ${w.icon} |`);
  });
  return lines.join('\n');
}

function contentTableBarChart(data) {
  const { items, axisLabel } = data;
  const lines = [];
  lines.push(`| Category | ${axisLabel || 'Value'} |`);
  lines.push('|----------|-------|');
  items.forEach(item => {
    lines.push(`| ${item.label} | ${item.description || '—'} |`);
  });
  return lines.join('\n');
}

function contentTableInvertedPyramid(data) {
  const { tiers } = data;
  const lines = [];
  lines.push('| Tier | Layer | Description |');
  lines.push('|------|-------|-------------|');
  tiers.forEach((t, i) => {
    lines.push(`| ${i + 1} | ${t.title} | ${t.description} |`);
  });
  return lines.join('\n');
}

function contentTableParallelCards(data) {
  const { cards } = data;
  const lines = [];
  lines.push('| Pillar | Key Features |');
  lines.push('|--------|-------------|');
  cards.forEach(c => {
    lines.push(`| ${c.title} | ${c.bullets.join(', ')} |`);
  });
  return lines.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// INFOGRAPHIC TYPE LABELS (for display in markdown)
// ─────────────────────────────────────────────────────────────────────────────

function getTypeLabel(type) {
  const labels = {
    comparison: 'Side-by-Side Comparison',
    process: 'Process Flow',
    useCase: 'Feature Cards',
    transformation: 'Before/After Transformation',
    timeline: 'Timeline',
    architecture: 'Architecture Diagram',
    checklist: 'Checklist',
    decision: 'Decision Flowchart',
    overview: 'Benefit Cards',
    dashboard: 'Performance Dashboard',
    barChart: 'Bar Chart',
    invertedPyramid: 'Capability Pyramid',
    parallelCards: 'Parallel Pillars',
  };
  return labels[type] || 'Infographic';
}

// ─────────────────────────────────────────────────────────────────────────────
// IDEATION + PROMPT GENERATION (two-step workflow)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Step 1: Suggest infographic ideas for review.
 * Returns a list of content ideas without generating prompts.
 */
function suggestInfographicIdeas(articleContent, options = {}) {
  const { count = 10 } = options;
  const { title, sections } = parseArticle(articleContent);

  if (sections.length === 0) {
    return { articleTitle: title, ideas: [] };
  }

  const analysis = analyzeArticle(title, sections);

  const builders = [
    buildComparisonFromTable,
    buildProcessRoadmap,
    buildUseCaseOverview,
    buildBeforeAfter,
    buildEvolutionTimeline,
    buildSystemArchitecture,
    buildChecklist,
    buildDecisionFramework,
    buildBenefitsOverview,
    buildDashboard,
    buildBarChart,
    buildInvertedPyramid,
    buildParallelCards,
  ];

  const concepts = [];
  const usedTypes = new Set();
  const usedConceptGroups = new Set();

  for (const builder of builders) {
    if (concepts.length >= count) break;
    try {
      const concept = builder(analysis);
      if (!concept) continue;

      const conceptGroup = getConceptGroup(concept.type);
      if (conceptGroup && usedConceptGroups.has(conceptGroup)) continue;
      if (usedTypes.has(concept.type)) continue;

      concepts.push(concept);
      usedTypes.add(concept.type);
      if (conceptGroup) usedConceptGroups.add(conceptGroup);
    } catch (err) {
      console.error(`Builder failed: ${err.message}`);
    }
  }

  // Build simplified idea list for review
  const ideas = concepts.map((concept, i) => {
    const contentSummary = summarizeConceptData(concept);
    return {
      id: i + 1,
      type: concept.type,
      typeLabel: getTypeLabel(concept.type),
      title: concept.heading,
      sourceSection: concept.sourceSection || 'Article Overview',
      description: describeIdea(concept),
      contentSummary,
      // Internal: keep full concept data for prompt generation
      _concept: concept
    };
  });

  return { articleTitle: title, ideas };
}

/**
 * Describe what an infographic idea shows (human-readable).
 */
function describeIdea(concept) {
  const { type, data } = concept;
  switch (type) {
    case 'comparison':
      return `A side-by-side comparison of ${data.columns.map(c => c.name).join(' vs ')} across ${data.columns[0].features.length} attributes`;
    case 'process':
      return `A ${data.steps.length}-step implementation flow: ${data.steps.slice(0, 3).map(s => s.label).join(' → ')}${data.steps.length > 3 ? ' → ...' : ''}`;
    case 'useCase':
      return `${data.items.length} use case cards: ${data.items.slice(0, 3).map(i => i.title).join(', ')}${data.items.length > 3 ? ', ...' : ''}`;
    case 'transformation':
      return `Before/after transformation showing ${data.before.length} pain points resolved by ${data.after.length} improvements`;
    case 'timeline':
      return `A ${data.stages.length}-stage evolution timeline from ${data.stages[0].title} to ${data.stages[data.stages.length - 1].title}`;
    case 'architecture':
      return `System architecture showing ${data.channels.length} input channels → ${data.engine} → ${data.routes.length} output routes`;
    case 'checklist':
      return `An ${data.items.length}-item essential checklist covering key requirements`;
    case 'decision':
      return `A decision framework with ${data.paths.length} paths: ${data.paths.map(p => p.title).join(', ')}`;
    case 'overview':
      return `${data.items.length} key benefit cards highlighting impact areas`;
    case 'dashboard':
      return `A performance dashboard with ${data.widgets.length} metric widgets`;
    case 'barChart':
      return `A horizontal bar chart comparing ${data.items.length} categories`;
    case 'invertedPyramid':
      return `A ${data.tiers.length}-tier capability pyramid from ${data.tiers[0].title} to ${data.tiers[data.tiers.length - 1].title}`;
    case 'parallelCards':
      return `${data.cards.length} parallel pillar cards: ${data.cards.map(c => c.title).join(', ')}`;
    default:
      return 'Infographic concept';
  }
}

/**
 * Summarize the actual content data for an idea.
 */
function summarizeConceptData(concept) {
  const { type, data } = concept;
  switch (type) {
    case 'comparison':
      return data.columns[0].features.map(f => f.key).join(', ');
    case 'process':
      return data.steps.map((s, i) => `${i + 1}. ${s.label}`).join('\n');
    case 'useCase':
      return data.items.map(i => `• ${i.title}: ${i.description}`).join('\n');
    case 'transformation':
      return `Before: ${data.before.join(', ')}\nAfter: ${data.after.join(', ')}`;
    case 'timeline':
      return data.stages.map(s => `${s.period}: ${s.title}`).join('\n');
    case 'architecture':
      return `Channels: ${data.channels.join(', ')}\nRoutes: ${data.routes.join(', ')}`;
    case 'checklist':
      return data.items.map(i => `☐ ${i.title}`).join('\n');
    case 'decision':
      return data.paths.map(p => `${p.title}: ${p.focus}`).join('\n');
    case 'overview':
      return data.items.map(i => `• ${i.title}: ${i.outcome}`).join('\n');
    case 'dashboard':
      return data.widgets.map(w => `${w.title}: ${w.description}`).join('\n');
    case 'barChart':
      return data.items.map(i => i.label).join(', ');
    case 'invertedPyramid':
      return data.tiers.map((t, i) => `Tier ${i + 1}: ${t.title}`).join('\n');
    case 'parallelCards':
      return data.cards.map(c => `${c.title}: ${c.bullets.join(', ')}`).join('\n');
    default:
      return '';
  }
}

/**
 * Step 2: Generate prompts for approved ideas.
 * Takes ideas (with _concept data) and produces the full plan.
 */
function generateInfographicPrompts(articleTitle, approvedIdeas) {
  const infographics = approvedIdeas.map((idea, i) => {
    const concept = idea._concept;
    const aiPrompt = generateDynamicPrompt(concept, i);

    return {
      index: i + 1,
      contentType: concept.type,
      typeLabel: getTypeLabel(concept.type),
      sectionHeading: concept.title,
      heading: concept.heading,
      keyPhrase: concept.keyPhrase,
      sourceSection: concept.sourceSection || 'Article Overview',
      layoutHint: concept.layoutHint || '',
      fileName: `${slugify(articleTitle)}-infographic-${i + 1}-${slugify(concept.title)}.png`,
      design: {
        format: BRAND.format,
        dimensions: BRAND.dimensions,
        background: BRAND.background,
        accentColor: BRAND.accent
      },
      content: concept.data,
      contentTable: generateContentTable(concept.type, concept.data),
      aiPrompt
    };
  });

  return {
    articleTitle,
    totalInfographics: infographics.length,
    brandGuidelines: BRAND,
    infographics
  };
}

/**
 * Save ideas to a readable markdown file for review.
 */
function saveIdeas(ideasResult, outputPath) {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const lines = [];
  lines.push(`# Infographic Ideas: ${ideasResult.articleTitle}`);
  lines.push('');
  lines.push(`${ideasResult.ideas.length} content ideas generated. Review, modify, or remove before generating prompts.`);
  lines.push('');

  for (const idea of ideasResult.ideas) {
    lines.push('---');
    lines.push('');
    lines.push(`## Idea ${idea.id}: ${idea.title}`);
    lines.push('');
    lines.push(`- **Type:** ${idea.typeLabel}`);
    lines.push(`- **Source Section:** "${idea.sourceSection}"`);
    lines.push(`- **What it shows:** ${idea.description}`);
    lines.push('');
    lines.push('**Content Summary:**');
    lines.push('```');
    lines.push(idea.contentSummary);
    lines.push('```');
    lines.push('');
  }

  const mdPath = outputPath.endsWith('.md') ? outputPath : outputPath.replace(/\.\w+$/, '.md');
  fs.writeFileSync(mdPath, lines.join('\n'), 'utf-8');
  return mdPath;
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN FUNCTIONS (original single-step workflow, kept for compatibility)
// ─────────────────────────────────────────────────────────────────────────────

function generateInfographics(articleContent, options = {}) {
  const { count = 10 } = options;
  const { title, sections } = parseArticle(articleContent);

  if (sections.length === 0) {
    return { articleTitle: title, totalInfographics: 0, brandGuidelines: BRAND, infographics: [] };
  }

  const analysis = analyzeArticle(title, sections);

  const builders = [
    buildComparisonFromTable,
    buildProcessRoadmap,
    buildUseCaseOverview,
    buildBeforeAfter,
    buildEvolutionTimeline,
    buildSystemArchitecture,
    buildChecklist,
    buildDecisionFramework,
    buildBenefitsOverview,
    buildDashboard,
    buildBarChart,
    buildInvertedPyramid,
    buildParallelCards,
  ];

  const concepts = [];
  const usedTypes = new Set();
  // Track conceptual overlap to prevent duplicates
  const usedConceptGroups = new Set();

  for (const builder of builders) {
    if (concepts.length >= count) break;
    try {
      const concept = builder(analysis);
      if (!concept) continue;

      // Prevent conceptual duplicates:
      // - process and hierarchy use the same source data (implementation phases)
      // - transformation and problemSolution are both before/after concepts
      const conceptGroup = getConceptGroup(concept.type);
      if (conceptGroup && usedConceptGroups.has(conceptGroup)) continue;

      // Allow max 1 of each type
      if (usedTypes.has(concept.type)) continue;

      concepts.push(concept);
      usedTypes.add(concept.type);
      if (conceptGroup) usedConceptGroups.add(conceptGroup);
    } catch (err) {
      console.error(`Builder failed: ${err.message}`);
    }
  }

  const infographics = concepts.map((concept, i) => {
    const aiPrompt = generateDynamicPrompt(concept, i);

    return {
      index: i + 1,
      contentType: concept.type,
      typeLabel: getTypeLabel(concept.type),
      sectionHeading: concept.title,
      heading: concept.heading,
      keyPhrase: concept.keyPhrase,
      sourceSection: concept.sourceSection || 'Article Overview',
      layoutHint: concept.layoutHint || '',
      fileName: `${slugify(analysis.title)}-infographic-${i + 1}-${slugify(concept.title)}.png`,
      design: {
        format: BRAND.format,
        dimensions: BRAND.dimensions,
        background: BRAND.background,
        accentColor: BRAND.accent
      },
      content: concept.data,
      contentTable: generateContentTable(concept.type, concept.data),
      aiPrompt
    };
  });

  return {
    articleTitle: title,
    totalInfographics: infographics.length,
    brandGuidelines: BRAND,
    infographics
  };
}

/**
 * Get the conceptual group for a type to prevent overlapping infographics.
 * Types in the same group will not both be generated.
 */
function getConceptGroup(type) {
  const groups = {
    transformation: 'before-after',
    problemSolution: 'before-after',
    useCase: 'use-case-decision',
    decision: 'use-case-decision',
  };
  return groups[type] || null;
}

// ─────────────────────────────────────────────────────────────────────────────
// OUTPUT — Markdown format matching hand-crafted quality standard
// ─────────────────────────────────────────────────────────────────────────────

function saveInfographicPlan(plan, outputPath) {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const mdPath = outputPath.replace(/\.\w+$/, '.md');
  fs.writeFileSync(mdPath, formatPlanAsMarkdown(plan), 'utf-8');

  return { markdown: mdPath };
}

function formatPlanAsMarkdown(plan) {
  const lines = [];

  // Header
  lines.push(`# Infographic Suggestions: ${plan.articleTitle}`);
  lines.push('');
  lines.push(`${plan.totalInfographics} infographic prompts using Rezo.ai brand guidelines.`);
  lines.push(`All 16:9 landscape (1920x1080px). Colors: #FFFFFF, #000000, #e31c3d only.`);
  lines.push('');

  // Each infographic
  for (const info of plan.infographics) {
    lines.push('---');
    lines.push('');
    lines.push(`## Infographic ${info.index}: ${info.sectionHeading} (${info.typeLabel})`);
    lines.push('');
    lines.push(`**Heading:** ${info.heading}`);
    lines.push('');
    lines.push(`**Filename:** \`${info.fileName}\``);
    lines.push('');

    // Content table
    lines.push('**Content:**');
    lines.push('');
    if (info.contentTable) {
      lines.push(info.contentTable);
    }
    lines.push('');

    // AI Prompt
    lines.push('**Nanobanana Prompt:**');
    lines.push('```');
    lines.push(info.aiPrompt);
    lines.push('```');
    lines.push('');

    // Placement
    lines.push(`**Best Placement:** After "${info.sourceSection}" section`);
    lines.push('');
  }

  // Summary placement guide
  lines.push('---');
  lines.push('');
  lines.push('## Summary: Infographic Placement Guide');
  lines.push('');
  lines.push('| # | Infographic | Type | Best Placement in Article |');
  lines.push('|---|-------------|------|---------------------------|');
  for (const info of plan.infographics) {
    lines.push(`| ${info.index} | ${info.sectionHeading} | ${info.typeLabel} | After "${info.sourceSection}" section |`);
  }

  return lines.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  generateInfographics,
  suggestInfographicIdeas,
  generateInfographicPrompts,
  saveIdeas,
  saveInfographicPlan,
  formatPlanAsMarkdown,
  parseArticle,
  BRAND,
  LAYOUT_VARIANTS
};
