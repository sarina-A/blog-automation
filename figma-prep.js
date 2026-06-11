#!/usr/bin/env node

/**
 * Figma Prep CLI
 *
 * Parses infographics.md and optionally starts a local server
 * for the Figma capture workflow.
 *
 * Usage:
 *   node figma-prep.js <infographics.md>              # Parse and output JSON
 *   node figma-prep.js <infographics.md> --serve       # Parse, output JSON, and start server
 *   node figma-prep.js <infographics.md> --serve --port 4000
 *
 * Output: JSON to stdout with parsed infographic data.
 * When --serve is used, the server runs until the process is killed.
 */

const path = require('path');
const { parseInfographicsMarkdown, startServer, getManifest } = require('./modules/figmaPrep');

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.error(`${colors[color]}${message}${colors.reset}`);
}

function parseArgs(argv) {
  const args = { positional: [] };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--serve') {
      args.serve = true;
    } else if (argv[i] === '--port' && argv[i + 1]) {
      args.port = parseInt(argv[i + 1], 10);
      i++;
    } else if (!argv[i].startsWith('--')) {
      args.positional.push(argv[i]);
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv);
  const markdownPath = args.positional[0];

  if (!markdownPath) {
    log('\nFigma Prep — Parse infographics.md for Figma workflow\n', 'cyan');
    log('Usage:', 'bright');
    log('  node figma-prep.js <infographics.md>              Parse and output JSON', 'yellow');
    log('  node figma-prep.js <infographics.md> --serve       Also start local server', 'yellow');
    log('  node figma-prep.js <infographics.md> --serve --port 4000\n', 'yellow');
    process.exit(1);
  }

  const resolvedPath = path.resolve(markdownPath);
  const outputDir = path.dirname(resolvedPath);

  log(`\nParsing: ${resolvedPath}`, 'cyan');

  const infographics = parseInfographicsMarkdown(resolvedPath);
  log(`Found ${infographics.length} infographics\n`, 'green');

  if (infographics.length === 0) {
    log('No infographics with Nanobanana prompts found.', 'red');
    process.exit(1);
  }

  if (args.serve) {
    const port = args.port || 3847;
    const { server, url, port: actualPort } = await startServer(outputDir, port);
    const manifest = getManifest(infographics, url);

    log(`Server running at ${url}`, 'green');
    log(`Serving files from: ${outputDir}`, 'cyan');
    log('Press Ctrl+C to stop\n', 'yellow');

    // Output manifest as JSON to stdout (for Claude to read)
    console.log(JSON.stringify({ baseUrl: url, outputDir, infographics: manifest }, null, 2));

    // Keep process alive
    process.on('SIGINT', () => {
      log('\nStopping server...', 'yellow');
      server.close(() => process.exit(0));
    });
    process.on('SIGTERM', () => {
      server.close(() => process.exit(0));
    });
  } else {
    // Just output parsed data as JSON
    const output = infographics.map(info => ({
      index: info.index,
      heading: info.heading,
      fileName: info.fileName,
      sectionHeading: info.sectionHeading,
      nanobananaPrompt: info.nanobananaPrompt,
      contentTable: info.contentTable,
      bestPlacement: info.bestPlacement
    }));

    console.log(JSON.stringify({ outputDir, infographics: output }, null, 2));
  }
}

main().catch(err => {
  log(`Error: ${err.message}`, 'red');
  process.exit(1);
});
