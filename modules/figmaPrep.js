#!/usr/bin/env node

/**
 * Figma Prep Module
 *
 * Parses infographics.md files and provides utilities for the
 * Figma-based infographic generation workflow.
 *
 * This module does NOT call Figma APIs directly — those are handled
 * by Claude via the Figma MCP tools during conversation.
 *
 * Responsibilities:
 *   - Parse infographics.md to extract prompts
 *   - Wrap Claude-generated HTML in a proper 1920x1080 document shell
 *   - Save HTML files to disk
 *   - Serve HTML files on localhost for Figma capture
 */

const fs = require('fs');
const path = require('path');
const http = require('http');

// ─────────────────────────────────────────────────────────────────────────────
// BRAND CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const BRAND = {
  white: '#FFFFFF',
  black: '#000000',
  red: '#e31c3d',
  redDark: '#8b0f20',
  lightPink: '#f5a3b3',
  veryLightPink: '#fce8ec',
  width: 1920,
  height: 1080
};

// ─────────────────────────────────────────────────────────────────────────────
// MARKDOWN PARSER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Parse an infographics.md file and extract each infographic's data.
 * Returns an array of objects with: index, heading, fileName, nanobananaPrompt,
 * contentTable (raw markdown), bestPlacement, sectionHeading.
 */
function parseInfographicsMarkdown(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const infographics = [];
  const sections = content.split(/^## Infographic \d+:/m).slice(1);

  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];

    // Section heading (the part after "## Infographic N:")
    const headingLine = section.match(/^(.+?)(?:\n|$)/);
    const sectionHeading = headingLine ? headingLine[1].trim() : `Infographic ${i + 1}`;

    // Display heading
    const displayHeadingMatch = section.match(/\*\*Heading:\*\*\s*(.+)/);
    const heading = displayHeadingMatch
      ? displayHeadingMatch[1].trim()
      : sectionHeading.replace(/\s*\([^)]+\)\s*$/, '');

    // Filename
    const fileMatch = section.match(/\*\*Filename:\*\*\s*`?([^`\n]+)`?/);
    const fileName = fileMatch ? fileMatch[1].trim() : `infographic-${i + 1}.png`;

    // Nanobanana prompt (the key piece for Figma workflow)
    const promptMatch = section.match(/\*\*Nanobanana Prompt:\*\*\s*\n```\n([\s\S]*?)\n```/);
    const nanobananaPrompt = promptMatch ? promptMatch[1].trim() : null;

    // Content table (raw markdown between **Content:** and the next **)
    const contentMatch = section.match(/\*\*Content:\*\*\s*\n([\s\S]*?)(?=\n\*\*|$)/);
    const contentTable = contentMatch ? contentMatch[1].trim() : '';

    // Best placement
    const placementMatch = section.match(/\*\*Best Placement:\*\*\s*(.+)/);
    const bestPlacement = placementMatch ? placementMatch[1].trim() : '';

    if (nanobananaPrompt) {
      infographics.push({
        index: i + 1,
        sectionHeading: sectionHeading.replace(/\s*\([^)]+\)\s*$/, '').trim(),
        heading,
        fileName,
        nanobananaPrompt,
        contentTable,
        bestPlacement
      });
    }
  }

  return infographics;
}

// ─────────────────────────────────────────────────────────────────────────────
// HTML UTILITIES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Wrap inner HTML content in a proper 1920x1080 document shell.
 * Claude generates the inner HTML/CSS; this provides the outer scaffold.
 */
function wrapHtml(innerContent, title = 'Infographic') {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=1920">
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }

    :root {
      --brand-white: ${BRAND.white};
      --brand-black: ${BRAND.black};
      --brand-red: ${BRAND.red};
      --brand-red-dark: ${BRAND.redDark};
      --brand-light-pink: ${BRAND.lightPink};
      --brand-very-light-pink: ${BRAND.veryLightPink};
    }

    body {
      margin: 0;
      padding: 0;
      background: #f0f0f0;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
    }

    .canvas {
      width: ${BRAND.width}px;
      height: ${BRAND.height}px;
      background: ${BRAND.white};
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      color: ${BRAND.black};
      overflow: hidden;
      position: relative;
      display: flex;
      flex-direction: column;
    }
  </style>
</head>
<body>
  <div class="canvas">
${innerContent}
  </div>
</body>
</html>`;
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Save an HTML string to a file in the given output directory.
 * Returns the full path to the saved file.
 */
function saveHtml(fileName, htmlContent, outputDir) {
  const htmlFileName = fileName.replace(/\.png$/i, '.html');
  const filePath = path.join(outputDir, htmlFileName);
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(filePath, htmlContent, 'utf-8');
  return filePath;
}

// ─────────────────────────────────────────────────────────────────────────────
// LOCAL SERVER
// ─────────────────────────────────────────────────────────────────────────────

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json'
};

/**
 * Start a static HTTP server to serve files from htmlDir.
 * Returns { server, url, port }.
 */
function startServer(htmlDir, port = 3847) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(req.url.split('?')[0]);
      let filePath = path.join(htmlDir, urlPath === '/' ? 'index.html' : urlPath);

      // Security: prevent directory traversal
      if (!filePath.startsWith(htmlDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      fs.readFile(filePath, (err, data) => {
        if (err) {
          // Try serving an index listing
          if (err.code === 'ENOENT') {
            // List HTML files if requesting root
            if (urlPath === '/') {
              const files = fs.readdirSync(htmlDir).filter(f => f.endsWith('.html'));
              const links = files.map(f => `<li><a href="/${f}">${f}</a></li>`).join('\n');
              res.writeHead(200, { 'Content-Type': 'text/html' });
              res.end(`<html><body><h1>Infographic HTML Files</h1><ul>${links}</ul></body></html>`);
              return;
            }
            res.writeHead(404);
            res.end('Not found');
          } else {
            res.writeHead(500);
            res.end('Server error');
          }
          return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
      });
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        // Try next port
        resolve(startServer(htmlDir, port + 1));
      } else {
        reject(err);
      }
    });

    server.listen(port, '127.0.0.1', () => {
      const url = `http://127.0.0.1:${port}`;
      resolve({ server, url, port });
    });
  });
}

/**
 * Stop the server.
 */
function stopServer(server) {
  return new Promise((resolve) => {
    if (server) {
      server.close(() => resolve());
    } else {
      resolve();
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// MANIFEST
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generate a manifest of URLs for Claude to iterate over.
 * Each entry has: index, name, fileName, htmlFile, url, nanobananaPrompt.
 */
function getManifest(infographics, baseUrl) {
  return infographics.map((info) => {
    const htmlFileName = info.fileName.replace(/\.png$/i, '.html');
    return {
      index: info.index,
      name: info.heading,
      fileName: info.fileName,
      htmlFile: htmlFileName,
      url: `${baseUrl}/${htmlFileName}`,
      nanobananaPrompt: info.nanobananaPrompt
    };
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  parseInfographicsMarkdown,
  wrapHtml,
  saveHtml,
  startServer,
  stopServer,
  getManifest,
  BRAND
};
