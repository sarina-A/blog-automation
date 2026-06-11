/**
 * Keyword Parser Module
 *
 * Parses NLP keywords from various input formats and analyzes current usage
 */

const fs = require('fs');

/**
 * Parse keywords from text format
 * Expected format:
 * keyword
 * currentCount/targetMin-targetMax
 *
 * Example:
 * agentic ai
 * 29/34-82
 */
function parseKeywordsFromText(text) {
  const lines = text.split('\n').filter(line => line.trim());
  const keywords = [];

  for (let i = 0; i < lines.length; i += 2) {
    if (i + 1 < lines.length) {
      const keyword = lines[i].trim();
      const counts = lines[i + 1].trim();

      const match = counts.match(/(\d+)\/(\d+)(?:-(\d+))?/);
      if (match) {
        keywords.push({
          keyword: keyword,
          current: parseInt(match[1]),
          targetMin: parseInt(match[2]),
          targetMax: match[3] ? parseInt(match[3]) : parseInt(match[2]),
          needed: parseInt(match[2]) - parseInt(match[1]),
          status: getStatus(parseInt(match[1]), parseInt(match[2]), match[3] ? parseInt(match[3]) : parseInt(match[2]))
        });
      }
    }
  }

  return keywords;
}

/**
 * Parse keywords from structured format (one line per keyword)
 * Format: keyword | current/targetMin-targetMax
 */
function parseKeywordsFromStructured(text) {
  const lines = text.split('\n').filter(line => line.trim());
  const keywords = [];

  lines.forEach(line => {
    // Skip comments and empty lines
    if (line.startsWith('#') || line.startsWith('//')) return;

    const parts = line.split(/[|\t]/).map(p => p.trim());
    if (parts.length >= 2) {
      const keyword = parts[0];
      const counts = parts[1];

      const match = counts.match(/(\d+)\/(\d+)(?:-(\d+))?/);
      if (match) {
        keywords.push({
          keyword: keyword,
          current: parseInt(match[1]),
          targetMin: parseInt(match[2]),
          targetMax: match[3] ? parseInt(match[3]) : parseInt(match[2]),
          needed: parseInt(match[2]) - parseInt(match[1]),
          status: getStatus(parseInt(match[1]), parseInt(match[2]), match[3] ? parseInt(match[3]) : parseInt(match[2]))
        });
      }
    }
  });

  return keywords;
}

/**
 * Determine keyword status
 */
function getStatus(current, targetMin, targetMax) {
  if (current < targetMin) return 'needs_more';
  if (current > targetMax) return 'reduce';
  return 'optimal';
}

/**
 * Analyze keywords and provide summary
 */
function analyzeKeywords(keywords) {
  const needsMore = keywords.filter(k => k.status === 'needs_more');
  const needsReduction = keywords.filter(k => k.status === 'reduce');
  const optimal = keywords.filter(k => k.status === 'optimal');

  // Sort by priority (how many more are needed)
  needsMore.sort((a, b) => Math.abs(b.needed) - Math.abs(a.needed));

  return {
    total: keywords.length,
    needsMore: needsMore.length,
    needsReduction: needsReduction.length,
    optimal: optimal.length,
    topPriority: needsMore.slice(0, 10),
    toReduce: needsReduction,
    summary: {
      needsMore,
      needsReduction,
      optimal
    }
  };
}

/**
 * Count keyword occurrences in text (case-insensitive)
 */
function countKeywordInText(text, keyword) {
  const lowerText = text.toLowerCase();
  const lowerKeyword = keyword.toLowerCase();

  // Use word boundaries to avoid partial matches
  const regex = new RegExp(`\\b${lowerKeyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
  const matches = lowerText.match(regex);

  return matches ? matches.length : 0;
}

/**
 * Analyze current keyword usage in article
 */
function analyzeArticle(articlePath, keywords) {
  const articleText = fs.readFileSync(articlePath, 'utf-8');

  return keywords.map(k => {
    const actualCount = countKeywordInText(articleText, k.keyword);
    return {
      ...k,
      actualCurrent: actualCount,
      difference: actualCount - k.current,
      updated: actualCount !== k.current
    };
  });
}

/**
 * Generate optimization report
 */
function generateReport(analysis) {
  const report = [];

  report.push('═'.repeat(80));
  report.push('SEO KEYWORD OPTIMIZATION REPORT');
  report.push('═'.repeat(80));
  report.push('');

  report.push(`Total Keywords: ${analysis.total}`);
  report.push(`✅ Optimal: ${analysis.optimal}`);
  report.push(`📈 Need More: ${analysis.needsMore}`);
  report.push(`📉 Need Reduction: ${analysis.needsReduction}`);
  report.push('');

  if (analysis.topPriority.length > 0) {
    report.push('🎯 TOP PRIORITY KEYWORDS (Need Most Additions):');
    report.push('─'.repeat(80));
    analysis.topPriority.forEach((k, i) => {
      report.push(`${i + 1}. "${k.keyword}"`);
      report.push(`   Current: ${k.current} | Target: ${k.targetMin}-${k.targetMax} | Need: +${Math.abs(k.needed)}`);
    });
    report.push('');
  }

  if (analysis.toReduce.length > 0) {
    report.push('⚠️  KEYWORDS TO REDUCE:');
    report.push('─'.repeat(80));
    analysis.toReduce.forEach((k, i) => {
      report.push(`${i + 1}. "${k.keyword}"`);
      report.push(`   Current: ${k.current} | Target: ${k.targetMin}-${k.targetMax} | Reduce by: ${k.current - k.targetMax}`);
    });
    report.push('');
  }

  report.push('═'.repeat(80));

  return report.join('\n');
}

/**
 * Load keywords from file
 */
function loadKeywordsFromFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');

  // Try to detect format
  if (content.includes('|') || content.includes('\t')) {
    return parseKeywordsFromStructured(content);
  } else {
    return parseKeywordsFromText(content);
  }
}

module.exports = {
  parseKeywordsFromText,
  parseKeywordsFromStructured,
  analyzeKeywords,
  countKeywordInText,
  analyzeArticle,
  generateReport,
  loadKeywordsFromFile,
  getStatus
};
