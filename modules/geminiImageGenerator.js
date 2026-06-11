/**
 * Gemini Image Generator Module
 *
 * Connects to Google AI Studio (Gemini) to generate infographic images
 * from Nanobanana prompts produced by infographicGenerator.js.
 *
 * Uses the gemini-3-pro-image-preview model for image generation.
 *
 * Usage:
 *   const { generateImages } = require('./modules/geminiImageGenerator');
 *   await generateImages(infographicPlan, outputDir);
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const sharp = require('sharp');

// ─────────────────────────────────────────────────────────────────────────────
// CONFIG
// ─────────────────────────────────────────────────────────────────────────────

const MODEL = 'gemini-3-pro-image-preview';
const API_BASE = 'generativelanguage.googleapis.com';
const DEFAULT_LOGO_SIZE = 84;
const DEFAULT_LOGO_MARGIN = 30;
const LOGO_PATH = path.join(__dirname, '..', 'assets', 'rezo-logo.png');

function getApiKey() {
  // Try environment variable first
  if (process.env.GOOGLE_AI_STUDIO_API_KEY) {
    return process.env.GOOGLE_AI_STUDIO_API_KEY;
  }

  // Try loading from .env file
  const envPath = path.join(__dirname, '..', '.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    const match = envContent.match(/^GOOGLE_AI_STUDIO_API_KEY=(.+)$/m);
    if (match && match[1] && !match[1].includes('your-')) {
      return match[1].trim();
    }
  }

  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// API CALL
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Call Gemini API to generate an image from a text prompt.
 * Returns a Buffer containing the image data (PNG).
 */
function callGeminiAPI(prompt, apiKey) {
  return new Promise((resolve, reject) => {
    const requestBody = JSON.stringify({
      contents: [{
        parts: [{
          text: prompt
        }]
      }],
      generationConfig: {
        responseModalities: ['image', 'text']
      }
    });

    const options = {
      hostname: API_BASE,
      path: `/v1beta/models/${MODEL}:generateContent?key=${apiKey}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(requestBody)
      }
    };

    const req = https.request(options, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf-8');

        if (res.statusCode !== 200) {
          let errorMsg = `Gemini API error (${res.statusCode})`;
          try {
            const errorData = JSON.parse(body);
            if (errorData.error && errorData.error.message) {
              errorMsg += `: ${errorData.error.message}`;
            }
          } catch (e) {
            errorMsg += `: ${body.substring(0, 200)}`;
          }
          reject(new Error(errorMsg));
          return;
        }

        try {
          const data = JSON.parse(body);
          const candidate = data.candidates && data.candidates[0];
          if (!candidate || !candidate.content || !candidate.content.parts) {
            reject(new Error('No content in Gemini response'));
            return;
          }

          // Find the image part in the response
          const imagePart = candidate.content.parts.find(
            p => p.inlineData && p.inlineData.mimeType && p.inlineData.mimeType.startsWith('image/')
          );

          if (!imagePart) {
            // Check if there's a text-only response (model declined to generate image)
            const textPart = candidate.content.parts.find(p => p.text);
            const reason = textPart ? textPart.text.substring(0, 200) : 'Unknown reason';
            reject(new Error(`No image generated. Model response: ${reason}`));
            return;
          }

          const imageBuffer = Buffer.from(imagePart.inlineData.data, 'base64');
          resolve(imageBuffer);
        } catch (e) {
          reject(new Error(`Failed to parse Gemini response: ${e.message}`));
        }
      });
    });

    req.on('error', (err) => {
      reject(new Error(`Network error calling Gemini API: ${err.message}`));
    });

    req.setTimeout(120000, () => {
      req.destroy();
      reject(new Error('Gemini API request timed out (120s)'));
    });

    req.write(requestBody);
    req.end();
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// LOGO OVERLAY
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Overlay the Rezo.ai logo on the top-left corner of an image.
 *
 * @param {Buffer} imageBuffer - The source image as a Buffer
 * @param {number} logoSize - Logo height/width in px (default 84)
 * @param {number} margin - Margin from top-left corner in px (default 30)
 * @returns {Buffer} The image with logo overlaid
 */
async function overlayLogo(imageBuffer, logoSize = DEFAULT_LOGO_SIZE, margin = DEFAULT_LOGO_MARGIN) {
  if (!fs.existsSync(LOGO_PATH)) {
    console.warn('   ⚠️  Logo file not found at assets/rezo-logo.png — skipping logo overlay');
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

/**
 * Generate a single infographic image.
 *
 * @param {object} infographic - Single infographic object from generateInfographics()
 * @param {string} outputDir - Directory to save the image
 * @param {string} apiKey - Google AI Studio API key
 * @param {object} logoOptions - { logoSize, logoMargin, skipLogo }
 * @returns {object} { success, filePath, error }
 */
async function generateSingleImage(infographic, outputDir, apiKey, logoOptions = {}) {
  const { logoSize = DEFAULT_LOGO_SIZE, logoMargin = DEFAULT_LOGO_MARGIN, skipLogo = false } = logoOptions;
  const fileName = infographic.fileName || `infographic-${infographic.index}.png`;
  const filePath = path.join(outputDir, fileName);

  try {
    console.log(`   🎨 Generating image ${infographic.index}: ${infographic.sectionHeading}...`);

    let imageBuffer = await callGeminiAPI(infographic.aiPrompt, apiKey);

    // Overlay Rezo.ai logo
    if (!skipLogo) {
      imageBuffer = await overlayLogo(imageBuffer, logoSize, logoMargin);
    }

    fs.writeFileSync(filePath, imageBuffer);

    console.log(`   ✅ Saved: ${fileName}`);
    return { success: true, filePath, fileName };
  } catch (err) {
    console.error(`   ❌ Failed image ${infographic.index}: ${err.message}`);
    return { success: false, filePath, fileName, error: err.message };
  }
}

/**
 * Generate all infographic images from an infographic plan.
 *
 * @param {object} plan - Result from generateInfographics() containing .infographics array
 * @param {string} outputDir - Directory to save images
 * @param {object} options - { sequential, delayMs, logoSize, logoMargin, skipLogo }
 * @returns {object} { total, succeeded, failed, results }
 */
async function generateImages(plan, outputDir, options = {}) {
  const { sequential = true, delayMs = 2000, logoSize, logoMargin, skipLogo } = options;
  const logoOptions = { logoSize, logoMargin, skipLogo };

  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error(
      'Google AI Studio API key not found.\n' +
      'Set GOOGLE_AI_STUDIO_API_KEY in your .env file or as an environment variable.\n' +
      'Get your key from: https://aistudio.google.com/apikey'
    );
  }

  if (!plan || !plan.infographics || plan.infographics.length === 0) {
    console.log('   ⚠️  No infographics to generate.');
    return { total: 0, succeeded: 0, failed: 0, results: [] };
  }

  // Ensure output directory exists
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  console.log(`\n🖼️  Generating ${plan.infographics.length} infographic images with Gemini (${MODEL})...\n`);

  const results = [];

  if (sequential) {
    for (let i = 0; i < plan.infographics.length; i++) {
      const result = await generateSingleImage(plan.infographics[i], outputDir, apiKey, logoOptions);
      results.push(result);

      // Delay between requests to avoid rate limiting
      if (i < plan.infographics.length - 1 && delayMs > 0) {
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }
  } else {
    // Parallel (use with caution — may hit rate limits)
    const promises = plan.infographics.map(info =>
      generateSingleImage(info, outputDir, apiKey, logoOptions)
    );
    const parallelResults = await Promise.allSettled(promises);
    for (const r of parallelResults) {
      results.push(r.status === 'fulfilled' ? r.value : { success: false, error: r.reason.message });
    }
  }

  const succeeded = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;

  console.log(`\n📊 Image generation complete: ${succeeded}/${results.length} succeeded`);
  if (failed > 0) {
    console.log(`   ⚠️  ${failed} image(s) failed — check errors above`);
  }

  return { total: results.length, succeeded, failed, results };
}

// ─────────────────────────────────────────────────────────────────────────────
// STANDALONE CLI
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generate images from an existing infographic markdown plan.
 * Extracts prompts and filenames from the markdown file.
 *
 * @param {string} markdownPath - Path to the infographic-suggestions.md file
 * @param {string} outputDir - Directory to save images (defaults to same dir as markdown)
 */
async function generateFromMarkdown(markdownPath, outputDir, options = {}) {
  if (!fs.existsSync(markdownPath)) {
    throw new Error(`Markdown file not found: ${markdownPath}`);
  }

  const content = fs.readFileSync(markdownPath, 'utf-8');
  const infographics = parseMarkdownPlan(content);

  if (infographics.length === 0) {
    throw new Error('No infographic prompts found in the markdown file.');
  }

  const dir = outputDir || path.dirname(markdownPath);
  const plan = { infographics, totalInfographics: infographics.length };

  return generateImages(plan, dir, options);
}

/**
 * Parse an infographic-suggestions.md file to extract prompts and filenames.
 */
function parseMarkdownPlan(content) {
  const infographics = [];
  const sections = content.split(/^## Infographic \d+:/m).slice(1);

  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];

    // Extract section heading (first line after the split)
    const headingMatch = section.match(/^(.+?)(?:\n|$)/);
    const sectionHeading = headingMatch ? headingMatch[1].replace(/\s*\(.+\)\s*$/, '').trim() : `Infographic ${i + 1}`;

    // Extract filename
    const fileMatch = section.match(/\*\*Filename:\*\*\s*`?([^`\n]+)`?/);
    const fileName = fileMatch ? fileMatch[1].trim() : `infographic-${i + 1}.png`;

    // Extract the Nanobanana prompt (content between ``` blocks after "Nanobanana Prompt")
    const promptMatch = section.match(/\*\*Nanobanana Prompt:\*\*\s*\n```\n([\s\S]*?)\n```/);
    const aiPrompt = promptMatch ? promptMatch[1].trim() : null;

    if (aiPrompt) {
      infographics.push({
        index: i + 1,
        sectionHeading,
        fileName,
        aiPrompt
      });
    }
  }

  return infographics;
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
  MODEL
};
