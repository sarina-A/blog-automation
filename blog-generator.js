#!/usr/bin/env node

/**
 * Rezo.ai Blog Article Generator (Claude Code Edition)
 *
 * This is a simple coordinator script. After running this, tell Claude Code
 * to generate the blog article using the topic you specified.
 *
 * Usage: node blog-generator.js "Your Topic Here"
 */

const fs = require('fs');
const path = require('path');

// Get topic from command line
const topic = process.argv[2];

if (!topic) {
  console.log('\n❌ Error: Topic is required\n');
  console.log('Usage: node blog-generator.js "Your Topic Here"\n');
  console.log('Example: node blog-generator.js "Multilingual Customer Support"\n');
  process.exit(1);
}

// Create topic slug
const topicSlug = topic.toLowerCase().replace(/[^a-z0-9]+/g, '-');

// Create output directory structure: output/[topic-slug]/
const baseOutputDir = path.join(__dirname, 'output');
const topicOutputDir = path.join(baseOutputDir, topicSlug);

// Create directories if they don't exist
if (!fs.existsSync(baseOutputDir)) {
  fs.mkdirSync(baseOutputDir, { recursive: true });
}
if (!fs.existsSync(topicOutputDir)) {
  fs.mkdirSync(topicOutputDir, { recursive: true });
}

console.log('\n🚀 Rezo.ai Blog Generator (Claude Code Edition)\n');
console.log(`📝 Topic: "${topic}"`);
console.log(`📁 Output folder: ./output/${topicSlug}/`);
console.log('═'.repeat(60));
console.log('\n✅ Setup complete!\n');
console.log('📋 Next step: Tell Claude Code to generate the blog:\n');
console.log(`   "Generate a Rezo.ai blog article about '${topic}'"\n`);
console.log('Claude Code will:');
console.log('  1. 🔍 Research the topic with web searches');
console.log('  2. 🔗 Find internal links from Rezo.ai blog');
console.log('  3. 📊 Gather industry statistics');
console.log('  4. 📝 Create a comprehensive outline');
console.log('  5. ✍️  Write a 2000-2500 word article');
console.log('  6. 💾 Generate output files\n');
console.log('Output files will be saved as:');
console.log(`  - ./output/${topicSlug}/research.md`);
console.log(`  - ./output/${topicSlug}/outline.md`);
console.log(`  - ./output/${topicSlug}/article.md\n`);
console.log('═'.repeat(60));

// Save topic info for reference
const configFile = path.join(topicOutputDir, 'config.json');
fs.writeFileSync(configFile, JSON.stringify({
  topic: topic,
  topicSlug: topicSlug,
  timestamp: new Date().toISOString(),
  outputDirectory: topicOutputDir,
  outputFiles: {
    config: 'config.json',
    research: 'research.md',
    outline: 'outline.md',
    article: 'article.md'
  }
}, null, 2));

console.log(`\n📄 Config saved: ./output/${topicSlug}/config.json\n`);
