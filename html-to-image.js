#!/usr/bin/env node

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

async function convertHTMLToImage(htmlPath, outputPath, width = 1200, height = 1600) {
    console.log(`\n📸 Converting ${path.basename(htmlPath)} to image...`);

    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();

    // Set viewport
    await page.setViewport({
        width: width,
        height: height,
        deviceScaleFactor: 2 // For high resolution
    });

    // Load the HTML file
    const htmlContent = fs.readFileSync(htmlPath, 'utf8');
    await page.setContent(htmlContent, {
        waitUntil: 'networkidle0'
    });

    // Take screenshot
    await page.screenshot({
        path: outputPath,
        type: 'png',
        fullPage: true
    });

    await browser.close();

    console.log(`✅ Saved: ${outputPath}`);
}

async function main() {
    const baseDir = path.join(__dirname, 'output', 'predictive-customer-support-using-agentic-ai');

    const files = [
        {
            html: path.join(baseDir, 'infographic-4-human-ai-collaboration.html'),
            output: path.join(baseDir, 'infographic-4-human-ai-collaboration.png'),
            width: 1200,
            height: 1400
        },
        {
            html: path.join(baseDir, 'infographic-5-implementation-roadmap.html'),
            output: path.join(baseDir, 'infographic-5-implementation-roadmap.png'),
            width: 1200,
            height: 2400
        }
    ];

    console.log('🚀 Starting HTML to Image conversion...\n');

    for (const file of files) {
        try {
            await convertHTMLToImage(file.html, file.output, file.width, file.height);
        } catch (error) {
            console.error(`❌ Error converting ${file.html}:`, error.message);
        }
    }

    console.log('\n✨ All conversions complete!\n');
}

main().catch(console.error);
