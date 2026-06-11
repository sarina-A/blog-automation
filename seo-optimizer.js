#!/usr/bin/env node

/**
 * Rezo.ai SEO Optimizer
 *
 * Optimizes blog articles with NLP keywords for better SEO performance
 *
 * Usage:
 *   node seo-optimizer.js <article-path> <keywords-file>
 *   node seo-optimizer.js output/topic-name/article.md keywords.txt
 */

const fs = require('fs');
const path = require('path');
const keywordParser = require('./modules/keywordParser');
const seoRewriter = require('./modules/seoRewriter');

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function printHeader() {
  console.log('\n' + '═'.repeat(80));
  log('🎯 Rezo.ai SEO Optimizer', 'cyan');
  log('Optimize your blog articles with NLP keywords', 'bright');
  console.log('═'.repeat(80) + '\n');
}

function printUsage() {
  console.log('Usage:');
  log('  node seo-optimizer.js <article-path> <keywords-file>', 'yellow');
  console.log('\nExample:');
  log('  node seo-optimizer.js output/agentic-ai-vs-generative-ai/article.md keywords.txt', 'green');
  console.log('\nKeywords File Format:');
  console.log('  keyword');
  console.log('  current/targetMin-targetMax');
  console.log('\nExample:');
  log('  agentic ai', 'cyan');
  log('  29/34-82', 'cyan');
  log('  generative ai', 'cyan');
  log('  21/22-43', 'cyan');
  console.log('');
}

function validateInputs(articlePath, keywordsPath) {
  const errors = [];

  if (!articlePath) {
    errors.push('❌ Article path is required');
  } else if (!fs.existsSync(articlePath)) {
    errors.push(`❌ Article file not found: ${articlePath}`);
  }

  if (!keywordsPath) {
    errors.push('❌ Keywords file path is required');
  } else if (!fs.existsSync(keywordsPath)) {
    errors.push(`❌ Keywords file not found: ${keywordsPath}`);
  }

  return errors;
}

async function main() {
  printHeader();

  // Get arguments
  const articlePath = process.argv[2];
  const keywordsPath = process.argv[3];

  // Validate inputs
  const errors = validateInputs(articlePath, keywordsPath);
  if (errors.length > 0) {
    errors.forEach(err => log(err, 'red'));
    console.log('');
    printUsage();
    process.exit(1);
  }

  try {
    // Step 1: Load and parse keywords
    log('📋 Step 1: Loading keywords...', 'cyan');
    const keywords = keywordParser.loadKeywordsFromFile(keywordsPath);
    log(`   ✓ Loaded ${keywords.length} keywords`, 'green');

    // Step 2: Analyze keywords
    log('\n📊 Step 2: Analyzing keyword targets...', 'cyan');
    const analysis = keywordParser.analyzeKeywords(keywords);
    log(`   ✓ Analysis complete`, 'green');
    log(`   • Need more: ${analysis.needsMore}`, 'yellow');
    log(`   • Need reduction: ${analysis.needsReduction}`, 'yellow');
    log(`   • Already optimal: ${analysis.optimal}`, 'yellow');

    // Step 3: Analyze current article
    log('\n📖 Step 3: Analyzing current article...', 'cyan');
    const articleDir = path.dirname(articlePath);
    const articleName = path.basename(articlePath, '.md');

    // Step 4: Generate optimization files
    log('\n📝 Step 4: Generating optimization files...', 'cyan');

    // Create SEO subdirectory
    const seoDir = path.join(articleDir, 'seo-optimization');
    if (!fs.existsSync(seoDir)) {
      fs.mkdirSync(seoDir, { recursive: true });
    }

    // Save analysis report
    const reportPath = path.join(seoDir, 'analysis-report.txt');
    const report = keywordParser.generateReport(analysis);
    fs.writeFileSync(reportPath, report, 'utf-8');
    log(`   ✓ Analysis report: ${path.relative(process.cwd(), reportPath)}`, 'green');

    // Save keywords reference
    const keywordsRefPath = path.join(seoDir, 'keywords-reference.md');
    seoRewriter.createKeywordsReference(keywords, keywordsRefPath);
    log(`   ✓ Keywords reference: ${path.relative(process.cwd(), keywordsRefPath)}`, 'green');

    // Save optimization instructions
    const instructionsPath = path.join(seoDir, 'optimization-instructions.md');
    const outputPath = path.join(articleDir, `${articleName}_optimized.md`);
    seoRewriter.saveInstructions(instructionsPath, keywords, analysis, articlePath, outputPath);
    log(`   ✓ Instructions: ${path.relative(process.cwd(), instructionsPath)}`, 'green');

    // Save full optimization prompt
    const articleContent = fs.readFileSync(articlePath, 'utf-8');
    const promptPath = path.join(seoDir, 'optimization-prompt.txt');
    const prompt = seoRewriter.generateOptimizationPrompt(articleContent, keywords, analysis);
    fs.writeFileSync(promptPath, prompt, 'utf-8');
    log(`   ✓ Full prompt: ${path.relative(process.cwd(), promptPath)}`, 'green');

    // Step 5: Display summary and next steps
    console.log('\n' + '═'.repeat(80));
    log('✅ SEO OPTIMIZATION SETUP COMPLETE!', 'green');
    console.log('═'.repeat(80));

    console.log('\n📁 Generated Files:');
    log(`   1. ${path.relative(process.cwd(), reportPath)}`, 'cyan');
    log(`   2. ${path.relative(process.cwd(), keywordsRefPath)}`, 'cyan');
    log(`   3. ${path.relative(process.cwd(), instructionsPath)}`, 'cyan');
    log(`   4. ${path.relative(process.cwd(), promptPath)}`, 'cyan');

    console.log('\n🎯 Top Priority Keywords to Add:');
    analysis.topPriority.slice(0, 5).forEach((k, i) => {
      log(`   ${i + 1}. "${k.keyword}" - need +${Math.abs(k.needed)} more`, 'yellow');
    });

    if (analysis.toReduce.length > 0) {
      console.log('\n⚠️  Keywords to Reduce:');
      analysis.toReduce.forEach((k, i) => {
        log(`   ${i + 1}. "${k.keyword}" - reduce by ${k.current - k.targetMax}`, 'red');
      });
    }

    // Define output paths for both formats
    const outputDocxPath = path.join(articleDir, `${articleName}_optimized.docx`);

    console.log('\n📋 Next Steps:');
    console.log('');
    log('Option 1: Use with Claude Code (Recommended)', 'bright');
    console.log('─'.repeat(80));
    console.log('Tell Claude Code:');
    log(`"Please read the file at ${promptPath} and optimize the article accordingly. Save the result to ${path.relative(process.cwd(), outputPath)}"`, 'green');
    console.log('');

    log('Option 2: Manual Review', 'bright');
    console.log('─'.repeat(80));
    console.log('1. Review the analysis report');
    console.log('2. Read the optimization instructions');
    console.log('3. Manually incorporate keywords into the article');
    console.log('');

    log('📄 Word Export:', 'bright');
    console.log('─'.repeat(80));
    console.log('After optimization, use seoRewriter.saveOptimizedArticle() to save as both .md and .docx:');
    log(`   const { saveOptimizedArticle } = require('./modules/seoRewriter');`, 'cyan');
    log(`   await saveOptimizedArticle(optimizedContent, '${path.relative(process.cwd(), outputPath)}');`, 'cyan');
    console.log('');
    console.log('Output files will be:');
    log(`   • Markdown: ${path.relative(process.cwd(), outputPath)}`, 'green');
    log(`   • Word:     ${path.relative(process.cwd(), outputDocxPath)}`, 'green');
    console.log('');

    console.log('═'.repeat(80));
    log(`📊 Summary: ${analysis.needsMore} keywords need additions, ${analysis.needsReduction} need reduction`, 'cyan');
    console.log('═'.repeat(80) + '\n');

  } catch (error) {
    log(`\n❌ Error: ${error.message}`, 'red');
    if (process.env.DEBUG) {
      console.error(error);
    }
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = { main };
