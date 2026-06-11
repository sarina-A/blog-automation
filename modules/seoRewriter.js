/**
 * SEO Rewriter Module
 *
 * Handles the SEO optimization logic and prompt generation for Claude
 */

const fs = require('fs');
const path = require('path');
const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType } = require('docx');

/**
 * Generate the SEO optimization prompt for Claude
 */
function generateOptimizationPrompt(articleContent, keywords, analysis) {
  const keywordList = keywords.map(k => {
    return `${k.keyword}\n${k.current}/${k.targetMin}${k.targetMax !== k.targetMin ? '-' + k.targetMax : ''}`;
  }).join('\n');

  const prompt = `Rewrite this article with subtle SEO improvements. I'll provide target keywords, but READABILITY COMES FIRST.

CORE PHILOSOPHY:
- Write for humans, not search engines
- A well-written article that misses some keyword targets is better than an awkward article that hits them all
- If a keyword doesn't fit naturally, skip it entirely
- Keyword targets are guidelines, not requirements

NATURAL WRITING RULES:
1. NEVER repeat the same keyword phrase in consecutive sentences or paragraphs
2. NEVER force a keyword into a sentence where it disrupts flow
3. Use synonyms, variations, and related terms instead of exact repeats
4. Spread keywords throughout the article - don't cluster them
5. Prefer semantic relevance over exact phrase matching
6. If adding a keyword requires awkward phrasing, don't add it
7. Read sentences aloud mentally - if they sound robotic or stuffed, rewrite them

PRESERVE ABSOLUTELY:
- The original voice and conversational tone
- Article structure, logical flow, and narrative arc
- All statistics, citations, quotes, and source links
- Target audience focus (CX leaders, executives)
- The article's core arguments and insights

KEYWORD INTEGRATION APPROACH:
- Aim for 60-80% of target frequencies (not 100%)
- Prioritize high-value placements: headings, opening paragraphs, conclusions
- Use natural variations (e.g., "customer experience" can count for "CX" contextually)
- Skip any keyword that would compromise quality
- When reducing overused keywords, replace with synonyms or rephrase entirely

KEYWORD GUIDELINES (targets are approximate, not mandatory):
Format: keyword | current/target range

${keywordList}

QUICK STATS:
- Total keywords: ${analysis.total}
- Suggested additions: ${analysis.needsMore}
- Suggested reductions: ${analysis.needsReduction}
- Already good: ${analysis.optimal}

FOCUS KEYWORDS (add if they fit naturally):
${analysis.topPriority.map((k, i) => `${i + 1}. "${k.keyword}" - try to add ~${Math.abs(k.needed)} more (only if natural)`).join('\n')}

${analysis.toReduce.length > 0 ? `KEYWORDS TO REDUCE (replace with synonyms or rephrase):
${analysis.toReduce.map((k, i) => `${i + 1}. "${k.keyword}" - currently overused, find natural alternatives`).join('\n')}` : ''}

ARTICLE TO REWRITE:
─────────────────────────────────────────────────────────────────────────────

${articleContent}

─────────────────────────────────────────────────────────────────────────────

Rewrite this article with improved SEO while keeping it engaging and natural. Remember:
- Quality over quantity - skip keywords that don't fit
- The reader should never notice the SEO optimization
- Every sentence should sound like a human wrote it for other humans
- When in doubt, prioritize readability`;

  return prompt;
}

/**
 * Generate a simplified instruction file for Claude Code
 */
function generateInstructionFile(keywords, analysis, articlePath, outputPath) {
  const instructions = `# SEO Optimization Instructions

## Article to Optimize
Input: ${articlePath}
Output: ${outputPath}

## Optimization Summary
- Total Keywords: ${analysis.total}
- Need More: ${analysis.needsMore} keywords
- Need Reduction: ${analysis.needsReduction} keywords
- Already Optimal: ${analysis.optimal} keywords

## Top Priority Keywords (Add These)
${analysis.topPriority.map((k, i) => `${i + 1}. "${k.keyword}" - Currently: ${k.current}, Target: ${k.targetMin}-${k.targetMax} (need +${Math.abs(k.needed)})`).join('\n')}

${analysis.toReduce.length > 0 ? `## Keywords to Reduce
${analysis.toReduce.map((k, i) => `${i + 1}. "${k.keyword}" - Currently: ${k.current}, Target: ${k.targetMin}-${k.targetMax} (reduce by ${k.current - k.targetMax})`).join('\n')}` : ''}

## All Keywords with Targets
${keywords.map(k => `- ${k.keyword}: ${k.current}/${k.targetMin}-${k.targetMax} ${k.status === 'needs_more' ? '(+' + Math.abs(k.needed) + ')' : k.status === 'reduce' ? '(-' + (k.current - k.targetMax) + ')' : '(✓)'}`).join('\n')}

## Instructions for Claude Code
1. Read the original article from: ${articlePath}
2. READABILITY FIRST - never sacrifice quality for keyword counts
3. Aim for 60-80% of keyword targets, not 100%
4. Skip any keyword that would make sentences awkward
5. Use synonyms and variations instead of exact repeats
6. Never cluster keywords - spread them naturally throughout
7. Save the optimized article to: ${outputPath}

## What to Maintain (Non-Negotiable)
✓ Natural, conversational flow - readers shouldn't notice SEO
✓ Professional tone for CX leaders and executives
✓ All statistics, citations, and source links
✓ Article structure and narrative arc
✓ Original voice and writing style

## Keyword Integration Guidelines
→ Prioritize headings, intros, and conclusions for key placements
→ Use natural variations (synonyms count toward intent)
→ Replace overused keywords with alternatives, don't just delete
→ If a keyword doesn't fit, skip it entirely
→ Read sentences aloud - if they sound stuffed, rewrite them
`;

  return instructions;
}

/**
 * Prepare optimization context for API-based processing
 */
function prepareOptimizationContext(articleContent, keywords, analysis) {
  return {
    article: articleContent,
    keywords: keywords,
    analysis: analysis,
    prompt: generateOptimizationPrompt(articleContent, keywords, analysis)
  };
}

/**
 * Save optimization instructions to file
 */
function saveInstructions(instructionsPath, keywords, analysis, articlePath, outputPath) {
  const instructions = generateInstructionFile(keywords, analysis, articlePath, outputPath);
  fs.writeFileSync(instructionsPath, instructions, 'utf-8');
  return instructionsPath;
}

/**
 * Create a keywords reference file for easy viewing
 */
function createKeywordsReference(keywords, outputPath) {
  const content = `# Keyword Optimization Reference

## Format
keyword | current/targetMin-targetMax | status

## Keywords List

${keywords.map(k => {
  const status = k.status === 'needs_more' ? `📈 +${Math.abs(k.needed)}` : k.status === 'reduce' ? `📉 -${k.current - k.targetMax}` : '✅ OK';
  return `${k.keyword} | ${k.current}/${k.targetMin}-${k.targetMax} | ${status}`;
}).join('\n')}

## Summary Statistics

Total Keywords: ${keywords.length}
Need More: ${keywords.filter(k => k.status === 'needs_more').length}
Need Reduction: ${keywords.filter(k => k.status === 'reduce').length}
Optimal: ${keywords.filter(k => k.status === 'optimal').length}
`;

  fs.writeFileSync(outputPath, content, 'utf-8');
  return outputPath;
}

/**
 * Parse markdown content and convert to Word document elements
 * @param {string} markdownContent - The markdown content to parse
 * @returns {Array} Array of docx Paragraph objects
 */
function parseMarkdownToDocx(markdownContent) {
  const lines = markdownContent.split('\n');
  const elements = [];
  let inTable = false;
  let tableRows = [];
  let tableHeaders = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmedLine = line.trim();

    // Skip empty lines
    if (!trimmedLine) {
      if (inTable && tableRows.length > 0) {
        // End of table, create it
        elements.push(createTable(tableHeaders, tableRows));
        inTable = false;
        tableRows = [];
        tableHeaders = [];
      }
      continue;
    }

    // Table detection
    if (trimmedLine.startsWith('|') && trimmedLine.endsWith('|')) {
      const cells = trimmedLine.split('|').filter(c => c.trim()).map(c => c.trim());

      // Check if it's a separator row (contains dashes)
      if (cells.every(c => /^[-:]+$/.test(c))) {
        continue; // Skip separator row
      }

      if (!inTable) {
        inTable = true;
        tableHeaders = cells;
      } else {
        tableRows.push(cells);
      }
      continue;
    }

    // If we were in a table but this line isn't a table row, close the table
    if (inTable && tableRows.length > 0) {
      elements.push(createTable(tableHeaders, tableRows));
      inTable = false;
      tableRows = [];
      tableHeaders = [];
    }

    // H1 heading
    if (trimmedLine.startsWith('# ')) {
      elements.push(new Paragraph({
        text: trimmedLine.substring(2),
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 400, after: 200 }
      }));
      continue;
    }

    // H2 heading
    if (trimmedLine.startsWith('## ')) {
      elements.push(new Paragraph({
        text: trimmedLine.substring(3),
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 300, after: 200 }
      }));
      continue;
    }

    // H3 heading
    if (trimmedLine.startsWith('### ')) {
      elements.push(new Paragraph({
        text: trimmedLine.substring(4),
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 200, after: 150 }
      }));
      continue;
    }

    // Bullet points
    if (trimmedLine.startsWith('- ') || trimmedLine.startsWith('* ')) {
      const bulletContent = trimmedLine.substring(2);
      const parsedRuns = parseInlineFormatting(bulletContent);
      elements.push(new Paragraph({
        children: parsedRuns,
        bullet: { level: 0 },
        spacing: { after: 100 }
      }));
      continue;
    }

    // Numbered list
    const numberedMatch = trimmedLine.match(/^(\d+)\.\s+(.+)$/);
    if (numberedMatch) {
      const listContent = numberedMatch[2];
      const parsedRuns = parseInlineFormatting(listContent);
      elements.push(new Paragraph({
        children: parsedRuns,
        numbering: { reference: 'default-numbering', level: 0 },
        spacing: { after: 100 }
      }));
      continue;
    }

    // Regular paragraph with inline formatting
    const parsedRuns = parseInlineFormatting(trimmedLine);
    elements.push(new Paragraph({
      children: parsedRuns,
      spacing: { after: 200 }
    }));
  }

  // Handle any remaining table
  if (inTable && tableRows.length > 0) {
    elements.push(createTable(tableHeaders, tableRows));
  }

  return elements;
}

/**
 * Parse inline markdown formatting (bold, italic)
 * @param {string} text - Text to parse
 * @returns {Array} Array of TextRun objects
 */
function parseInlineFormatting(text) {
  const runs = [];
  let remaining = text;

  // Pattern to match **bold** or *italic* or ***bold italic***
  const pattern = /(\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|\*(.+?)\*)/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    // Add text before the match
    if (match.index > lastIndex) {
      runs.push(new TextRun(text.substring(lastIndex, match.index)));
    }

    // Determine formatting
    if (match[2]) {
      // Bold italic (***text***)
      runs.push(new TextRun({ text: match[2], bold: true, italics: true }));
    } else if (match[3]) {
      // Bold (**text**)
      runs.push(new TextRun({ text: match[3], bold: true }));
    } else if (match[4]) {
      // Italic (*text*)
      runs.push(new TextRun({ text: match[4], italics: true }));
    }

    lastIndex = match.index + match[0].length;
  }

  // Add remaining text
  if (lastIndex < text.length) {
    runs.push(new TextRun(text.substring(lastIndex)));
  }

  // If no formatting was found, return the original text
  if (runs.length === 0) {
    runs.push(new TextRun(text));
  }

  return runs;
}

/**
 * Create a docx Table from headers and rows
 * @param {Array} headers - Table header cells
 * @param {Array} rows - Array of row arrays
 * @returns {Table} docx Table object
 */
function createTable(headers, rows) {
  const tableRows = [];

  // Header row
  tableRows.push(new TableRow({
    children: headers.map(header => new TableCell({
      children: [new Paragraph({
        children: [new TextRun({ text: header, bold: true })]
      })]
    }))
  }));

  // Data rows
  rows.forEach(row => {
    tableRows.push(new TableRow({
      children: row.map(cell => new TableCell({
        children: [new Paragraph(cell)]
      }))
    }));
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: tableRows
  });
}

/**
 * Save optimized article content to a Word document
 * @param {string} content - The optimized article content (markdown format)
 * @param {string} outputPath - Path to save the Word document
 * @param {string} title - Optional title for the document
 * @returns {Promise<string>} Path to the saved document
 */
async function saveToWord(content, outputPath, title = null) {
  try {
    // Parse content to docx elements
    const contentElements = parseMarkdownToDocx(content);

    // Create document with optional title
    const docChildren = [];

    if (title) {
      docChildren.push(new Paragraph({
        text: title,
        heading: HeadingLevel.TITLE,
        spacing: { after: 300 }
      }));
    }

    docChildren.push(...contentElements);

    const doc = new Document({
      numbering: {
        config: [{
          reference: 'default-numbering',
          levels: [{
            level: 0,
            format: 'decimal',
            text: '%1.',
            alignment: 'start',
            style: { paragraph: { indent: { left: 720, hanging: 360 } } }
          }]
        }]
      },
      sections: [{
        properties: {},
        children: docChildren
      }]
    });

    // Generate and save the document
    const buffer = await Packer.toBuffer(doc);

    // Ensure directory exists
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(outputPath, buffer);
    return outputPath;
  } catch (error) {
    console.error(`Failed to save Word document: ${error.message}`);
    throw error;
  }
}

/**
 * Save optimized article to both markdown and Word formats
 * @param {string} content - The optimized article content
 * @param {string} basePath - Base path without extension
 * @param {string} title - Optional title for the document
 * @returns {Promise<Object>} Paths to saved files
 */
async function saveOptimizedArticle(content, basePath, title = null) {
  const mdPath = basePath.endsWith('.md') ? basePath : `${basePath}.md`;
  const docxPath = mdPath.replace('.md', '.docx');

  // Save markdown
  const dir = path.dirname(mdPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(mdPath, content, 'utf-8');

  // Save Word document
  await saveToWord(content, docxPath, title);

  return {
    markdown: mdPath,
    word: docxPath
  };
}

module.exports = {
  generateOptimizationPrompt,
  generateInstructionFile,
  prepareOptimizationContext,
  saveInstructions,
  createKeywordsReference,
  saveToWord,
  saveOptimizedArticle,
  parseMarkdownToDocx
};
