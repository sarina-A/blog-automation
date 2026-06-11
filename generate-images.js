#!/usr/bin/env node

/**
 * Infographic Image Generator CLI
 *
 * Generates infographic images from markdown plans.
 * Supports multiple providers:
 *   - html (default): Builds HTML/CSS and screenshots with Puppeteer. Free, no API key.
 *   - gemini: Uses Google Gemini API with Nanobanana prompts. Requires API key.
 *
 * Automatically overlays the Rezo.ai logo on each image.
 *
 * Usage:
 *   node generate-images.js <infographic-suggestions.md> [output-dir] [options]
 *
 * Options:
 *   --provider <name>  Image provider: "html" (default, free) or "gemini"
 *   --logo-size <px>   Logo size in pixels (default: 84)
 *   --no-logo          Skip logo overlay
 *   --save-html        Save intermediate HTML files (html provider only)
 *
 * Examples:
 *   node generate-images.js output/my-topic/infographics.md
 *   node generate-images.js output/my-topic/infographics.md --provider gemini
 *   node generate-images.js output/my-topic/infographics.md --no-logo
 */

const path = require('path');

const PROVIDERS = {
  html: () => require('./modules/htmlImageGenerator'),
  gemini: () => require('./modules/geminiImageGenerator')
};

function getProvider(name) {
  const key = (name || 'html').toLowerCase();
  if (!PROVIDERS[key]) {
    throw new Error(`Unknown provider "${name}". Available: ${Object.keys(PROVIDERS).join(', ')}`);
  }
  return PROVIDERS[key]();
}

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function parseArgs(argv) {
  const args = { positional: [] };

  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--logo-size' && argv[i + 1]) {
      args.logoSize = parseInt(argv[i + 1], 10);
      i++;
    } else if (argv[i] === '--provider' && argv[i + 1]) {
      args.provider = argv[i + 1];
      i++;
    } else if (argv[i] === '--no-logo') {
      args.skipLogo = true;
    } else if (argv[i] === '--save-html') {
      args.saveHtml = true;
    } else if (!argv[i].startsWith('--')) {
      args.positional.push(argv[i]);
    }
  }

  return args;
}

async function main() {
  const args = parseArgs(process.argv);
  const providerName = args.provider || 'html';

  console.log('\n' + '='.repeat(70));
  log(`Rezo.ai Infographic Image Generator (${providerName})`, 'cyan');
  log(`Generates images from Nanobanana prompts using ${providerName}`, 'bright');
  console.log('='.repeat(70) + '\n');

  const markdownPath = args.positional[0];
  const outputDir = args.positional[1];

  if (!markdownPath) {
    log('Error: Path to infographic-suggestions.md is required\n', 'red');
    console.log('Usage:');
    log('  node generate-images.js <infographic-suggestions.md> [output-dir] [options]\n', 'yellow');
    console.log('Options:');
    log('  --provider <name>  Provider: "html" (default, free) or "gemini"', 'yellow');
    log('  --logo-size <px>   Logo size in pixels (default: 84)', 'yellow');
    log('  --no-logo          Skip logo overlay', 'yellow');
    log('  --save-html        Save intermediate HTML files (html provider only)\n', 'yellow');
    console.log('Examples:');
    log('  node generate-images.js output/my-topic/infographics.md', 'green');
    log('  node generate-images.js output/my-topic/infographics.md --provider gemini', 'green');
    log('  node generate-images.js output/my-topic/infographics.md --no-logo', 'green');
    console.log('');
    process.exit(1);
  }

  try {
    const provider = getProvider(providerName);
    const resolvedPath = path.resolve(markdownPath);
    const resolvedOutput = outputDir ? path.resolve(outputDir) : undefined;

    log(`Provider: ${providerName}`, 'cyan');
    log(`Input: ${resolvedPath}`, 'cyan');
    if (resolvedOutput) log(`Output: ${resolvedOutput}`, 'cyan');
    if (args.skipLogo) {
      log('Logo overlay: disabled', 'yellow');
    } else {
      log(`Logo size: ${args.logoSize || 84}px (top-left)`, 'cyan');
    }
    console.log('');

    const options = {};
    if (args.logoSize) options.logoSize = args.logoSize;
    if (args.skipLogo) options.skipLogo = true;
    if (args.saveHtml) options.saveHtml = true;

    const result = await provider.generateFromMarkdown(resolvedPath, resolvedOutput, options);

    console.log('\n' + '='.repeat(70));
    if (result.failed === 0) {
      log(`All ${result.succeeded} infographic images generated successfully!`, 'green');
    } else {
      log(`${result.succeeded}/${result.total} images generated (${result.failed} failed)`, 'yellow');
    }
    console.log('='.repeat(70) + '\n');

  } catch (err) {
    log(`\nError: ${err.message}`, 'red');
    process.exit(1);
  }
}

main();
