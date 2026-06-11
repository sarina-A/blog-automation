#!/usr/bin/env node

/**
 * Convert Markdown Article to DOCX
 *
 * Usage: node convert-to-docx.js <path-to-markdown-file>
 */

const fs = require('fs');
const path = require('path');
const { Document, Paragraph, TextRun, HeadingLevel, AlignmentType, Packer, ExternalHyperlink } = require('docx');

// Get markdown file path from command line
const markdownPath = process.argv[2];

if (!markdownPath) {
  console.log('\n❌ Error: Markdown file path is required\n');
  console.log('Usage: node convert-to-docx.js <path-to-markdown-file>\n');
  console.log('Example: node convert-to-docx.js output/multilingual-customer-support/article.md\n');
  process.exit(1);
}

// Check if file exists
if (!fs.existsSync(markdownPath)) {
  console.log(`\n❌ Error: File not found: ${markdownPath}\n`);
  process.exit(1);
}

console.log('\n📄 Converting Markdown to DOCX...\n');
console.log(`📝 Input: ${markdownPath}`);

// Read markdown file
const markdownContent = fs.readFileSync(markdownPath, 'utf8');

// Parse markdown and create Word document
const paragraphs = [];

// Split content into lines
const lines = markdownContent.split('\n');

let inList = false;
let currentParagraphText = [];

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const trimmedLine = line.trim();

  // Skip empty lines (but end current paragraph)
  if (trimmedLine === '') {
    if (currentParagraphText.length > 0) {
      paragraphs.push(createParagraphFromText(currentParagraphText.join(' ')));
      currentParagraphText = [];
    }
    inList = false;
    continue;
  }

  // H1 Heading
  if (trimmedLine.startsWith('# ') && !trimmedLine.startsWith('##')) {
    if (currentParagraphText.length > 0) {
      paragraphs.push(createParagraphFromText(currentParagraphText.join(' ')));
      currentParagraphText = [];
    }
    paragraphs.push(new Paragraph({
      text: trimmedLine.replace(/^# /, ''),
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    }));
    continue;
  }

  // H2 Heading
  if (trimmedLine.startsWith('## ') && !trimmedLine.startsWith('###')) {
    if (currentParagraphText.length > 0) {
      paragraphs.push(createParagraphFromText(currentParagraphText.join(' ')));
      currentParagraphText = [];
    }
    paragraphs.push(new Paragraph({
      text: trimmedLine.replace(/^## /, ''),
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 360, after: 180 }
    }));
    inList = false;
    continue;
  }

  // H3 Heading
  if (trimmedLine.startsWith('### ')) {
    if (currentParagraphText.length > 0) {
      paragraphs.push(createParagraphFromText(currentParagraphText.join(' ')));
      currentParagraphText = [];
    }
    paragraphs.push(new Paragraph({
      text: trimmedLine.replace(/^### /, ''),
      heading: HeadingLevel.HEADING_3,
      spacing: { before: 280, after: 140 }
    }));
    inList = false;
    continue;
  }

  // Bullet point
  if (trimmedLine.startsWith('- ') || trimmedLine.startsWith('* ')) {
    if (currentParagraphText.length > 0) {
      paragraphs.push(createParagraphFromText(currentParagraphText.join(' ')));
      currentParagraphText = [];
    }
    const bulletText = trimmedLine.replace(/^[-*] /, '');
    paragraphs.push(createBulletPoint(bulletText));
    inList = true;
    continue;
  }

  // Horizontal rule
  if (trimmedLine === '---' || trimmedLine === '***') {
    if (currentParagraphText.length > 0) {
      paragraphs.push(createParagraphFromText(currentParagraphText.join(' ')));
      currentParagraphText = [];
    }
    paragraphs.push(new Paragraph({
      text: '',
      spacing: { before: 200, after: 200 },
      border: {
        bottom: {
          color: '000000',
          space: 1,
          style: 'single',
          size: 6
        }
      }
    }));
    continue;
  }

  // Bold metadata line (Word Count, etc.)
  if (trimmedLine.startsWith('**') && trimmedLine.includes(':')) {
    if (currentParagraphText.length > 0) {
      paragraphs.push(createParagraphFromText(currentParagraphText.join(' ')));
      currentParagraphText = [];
    }
    paragraphs.push(createParagraphFromText(trimmedLine));
    continue;
  }

  // Regular text - accumulate for paragraph
  currentParagraphText.push(trimmedLine);
}

// Add any remaining paragraph text
if (currentParagraphText.length > 0) {
  paragraphs.push(createParagraphFromText(currentParagraphText.join(' ')));
}

// Create document
const doc = new Document({
  sections: [{
    properties: {
      page: {
        margin: {
          top: 1440,  // 1 inch
          right: 1440,
          bottom: 1440,
          left: 1440
        }
      }
    },
    children: paragraphs
  }]
});

// Generate output path
const outputPath = markdownPath.replace(/\.md$/, '.docx');

// Save document
Packer.toBuffer(doc).then(buffer => {
  fs.writeFileSync(outputPath, buffer);
  console.log(`✅ Success: ${outputPath}\n`);
});

/**
 * Create a paragraph from text with inline formatting
 */
function createParagraphFromText(text) {
  const textRuns = [];
  let currentPos = 0;

  // Handle bold text **text**
  const boldRegex = /\*\*([^*]+)\*\*/g;
  let match;
  let lastIndex = 0;

  const allMatches = [];

  // Find all bold matches
  while ((match = boldRegex.exec(text)) !== null) {
    allMatches.push({ start: match.index, end: match.index + match[0].length, text: match[1], type: 'bold' });
  }

  // Find all internal link matches [INTERNAL LINK: ...]
  const internalLinkRegex = /\[INTERNAL LINK: ([^\]]+)\]/g;
  while ((match = internalLinkRegex.exec(text)) !== null) {
    allMatches.push({ start: match.index, end: match.index + match[0].length, text: match[1], type: 'link' });
  }

  // Find all hyperlink matches [text](url)
  const hyperlinkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  while ((match = hyperlinkRegex.exec(text)) !== null) {
    allMatches.push({ start: match.index, end: match.index + match[0].length, text: match[1], url: match[2], type: 'hyperlink' });
  }

  // Sort matches by position
  allMatches.sort((a, b) => a.start - b.start);

  // Build text runs
  lastIndex = 0;
  for (const match of allMatches) {
    // Add text before match
    if (match.start > lastIndex) {
      textRuns.push(new TextRun(text.substring(lastIndex, match.start)));
    }

    // Add formatted text
    if (match.type === 'bold') {
      textRuns.push(new TextRun({ text: match.text, bold: true }));
    } else if (match.type === 'link') {
      textRuns.push(new TextRun({ text: `[INTERNAL LINK: ${match.text}]`, color: '0066CC', underline: {} }));
    } else if (match.type === 'hyperlink') {
      textRuns.push(new TextRun({ text: match.text, color: '0066CC', underline: {} }));
    }

    lastIndex = match.end;
  }

  // Add remaining text
  if (lastIndex < text.length) {
    textRuns.push(new TextRun(text.substring(lastIndex)));
  }

  // If no formatting found, just add plain text
  if (textRuns.length === 0) {
    textRuns.push(new TextRun(text));
  }

  return new Paragraph({
    children: textRuns,
    spacing: { after: 200 }
  });
}

/**
 * Create a bullet point paragraph
 */
function createBulletPoint(text) {
  return new Paragraph({
    text: text,
    bullet: {
      level: 0
    },
    spacing: { after: 120 }
  });
}
