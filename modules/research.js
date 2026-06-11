const axios = require('axios');
const cheerio = require('cheerio');
const { OpenAI } = require('openai');

/**
 * Research Module
 * Handles all research-related tasks including web searches, keyword research,
 * internal link discovery, and statistics gathering.
 */
class ResearchModule {
  constructor(topic, config) {
    this.topic = topic;
    this.config = config;
    this.openai = new OpenAI({ apiKey: config.openaiApiKey });
  }

  /**
   * Search for top-ranking articles on the topic
   * Uses AI to simulate search results and gather relevant information
   */
  async searchTopArticles() {
    try {
      const prompt = `You are an SEO content strategist analyzing the competitive landscape for the topic "${this.topic}" in the contact center, customer experience, and AI automation space.

Instead of listing specific articles, provide a competitive content gap analysis:

1. Common angles: What are the 5-7 most common angles/approaches that existing content takes on this topic?
2. Typical coverage: What subtopics are typically well-covered in existing content?
3. Content gaps: What 3-5 angles, subtopics, or perspectives are underserved or missing from typical coverage? These represent opportunities for our article to stand out.
4. Audience gaps: Are there specific audience segments (e.g., mid-market vs enterprise, specific industries) that existing content ignores?
5. Format opportunities: What content formats (case studies, data-driven, frameworks, checklists) are underrepresented?

Format as JSON with:
- commonAngles: array of { angle, description }
- typicalCoverage: array of subtopics commonly covered
- contentGaps: array of { gap, opportunity, whyItMatters }
- audienceGaps: array of { segment, opportunity }
- formatOpportunities: array of { format, whyUnderserved }`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are an SEO content strategist specializing in contact center and CX content. Provide honest competitive analysis, not fabricated article listings.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('Error analyzing competitive content:', error.message);
      return {
        commonAngles: [],
        typicalCoverage: [],
        contentGaps: [],
        audienceGaps: [],
        formatOpportunities: []
      };
    }
  }

  /**
   * Find long-tail keyword variations and related search queries
   */
  async findKeywords() {
    try {
      const prompt = `Generate a comprehensive keyword research report for the topic: "${this.topic}"

Include:
1. Primary keyword (the main topic phrase)
2. 10-15 long-tail keyword variations (4+ words each)
3. 8-10 related search queries
4. 5-7 question-based keywords (who, what, when, where, why, how)
5. 5-7 LSI (Latent Semantic Indexing) keywords
6. Search intent for each category (informational, commercial, transactional)

Focus on contact center, customer experience, and AI automation context.

Format as JSON with sections: primaryKeyword, longTailKeywords (array with keyword and searchIntent), relatedQueries (array), questionKeywords (array), lsiKeywords (array)`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are an SEO expert specializing in contact center and CX keywords.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.6,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('Error finding keywords:', error.message);
      return {
        primaryKeyword: this.topic,
        longTailKeywords: [],
        relatedQueries: [],
        questionKeywords: [],
        lsiKeywords: []
      };
    }
  }

  /**
   * Find relevant internal articles from Rezo.ai blog
   */
  async findInternalLinks() {
    try {
      // Fetch Rezo.ai blog page
      const response = await axios.get('https://www.rezo.ai/our-blogs', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        timeout: 15000
      });

      const $ = cheerio.load(response.data);
      const articles = [];

      // Extract article links (adjust selectors based on actual page structure)
      $('a[href*="/our-blogs/"]').each((i, elem) => {
        const url = $(elem).attr('href');
        const title = $(elem).text().trim();

        if (url && title && url.includes('/our-blogs/') && !url.endsWith('/our-blogs')) {
          const fullUrl = url.startsWith('http') ? url : `https://www.rezo.ai${url}`;

          if (!articles.some(a => a.url === fullUrl)) {
            articles.push({
              title: title || 'Untitled',
              url: fullUrl,
              slug: url.split('/').pop()
            });
          }
        }
      });

      // Use AI to identify most relevant articles for the topic
      if (articles.length > 0) {
        const relevantArticles = await this.identifyRelevantArticles(articles);
        return relevantArticles;
      }

      return articles.slice(0, 10);
    } catch (error) {
      console.error('Error finding internal links:', error.message);
      // Return fallback articles
      return [
        {
          title: 'Complete Guide to Contact Center Automation',
          url: 'https://www.rezo.ai/our-blogs/complete-guide-to-contact-center-automation',
          slug: 'complete-guide-to-contact-center-automation'
        },
        {
          title: '10 Key Contact Center Metrics and KPI to Improve Performance',
          url: 'https://www.rezo.ai/our-blogs/10-key-contact-center-metrics-and-kpi-to-improve-performance',
          slug: '10-key-contact-center-metrics-and-kpi-to-improve-performance'
        },
        {
          title: 'What is Call Center Quality Assurance',
          url: 'https://www.rezo.ai/our-blogs/what-is-call-center-quality-assurance',
          slug: 'what-is-call-center-quality-assurance'
        }
      ];
    }
  }

  /**
   * Use AI to identify the most relevant articles for interlinking
   */
  async identifyRelevantArticles(articles) {
    try {
      const articlesText = articles.map(a => `${a.title} (${a.slug})`).join('\n');

      const prompt = `Given the topic "${this.topic}", identify the 5-8 most relevant articles from this list for internal linking:

${articlesText}

Return only the slugs of the most relevant articles as a JSON array.
Format: { "relevantSlugs": ["slug1", "slug2", ...] }`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are a content strategist identifying relevant internal links.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        response_format: { type: 'json_object' }
      });

      const result = JSON.parse(response.choices[0].message.content);
      const relevantSlugs = result.relevantSlugs || [];

      return articles.filter(a => relevantSlugs.includes(a.slug));
    } catch (error) {
      console.error('Error identifying relevant articles:', error.message);
      return articles.slice(0, 5);
    }
  }

  /**
   * Gather industry statistics from trusted sources
   */
  async gatherStatistics() {
    try {
      const prompt = `Find 8-10 recent, relevant industry statistics about "${this.topic}" in the contact center and customer experience space.

IMPORTANT: Only include statistics you are highly confident are real and accurate. These will be published in a professional blog. Do NOT invent or fabricate any statistics. If you are unsure about a statistic, do not include it.

Preferred sources (but only if you're confident the stat is real):
- Salesforce
- McKinsey & Company
- Gartner
- Forrester
- Deloitte
- PwC
- EY (Ernst & Young)
- KPMG

For each statistic, provide:
1. The statistic (e.g., "85% of customer interactions will be managed without human agents by 2025")
2. The source (must be a real, named report or publication)
3. Year of publication
4. Context about what the statistic measures
5. A confidence level: "high" if you are very confident this is a real, accurate statistic, or "medium" if you believe it is real but cannot be 100% certain

Format as JSON with:
- statistics: array of objects containing: statistic, source, year, context, confidence
- disclaimer: "All statistics must be manually verified before publishing. AI-generated research may contain inaccuracies."`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: 'You are a research analyst gathering industry statistics from reputable sources. Only cite statistics you are highly confident are real. Never fabricate statistics or URLs.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        response_format: { type: 'json_object' }
      });

      const result = JSON.parse(response.choices[0].message.content);
      const statistics = result.statistics || [];
      // Attach verification disclaimer to every result
      return {
        items: statistics,
        disclaimer: result.disclaimer || 'All statistics must be manually verified before publishing.'
      };
    } catch (error) {
      console.error('Error gathering statistics:', error.message);
      return { items: [], disclaimer: 'All statistics must be manually verified before publishing.' };
    }
  }

  /**
   * Generate FAQ questions based on the topic and keyword research
   * These target featured snippets and FAQ schema markup
   */
  async generateFAQQuestions(keywords) {
    try {
      const questionKeywords = keywords?.questionKeywords || [];
      const relatedQueries = keywords?.relatedQueries || [];

      const prompt = `Generate 4-5 FAQ questions for a blog article about "${this.topic}" in the contact center and customer experience space.

${questionKeywords.length > 0 ? `Question-based keywords from research:\n${questionKeywords.map(q => `- ${q}`).join('\n')}\n` : ''}
${relatedQueries.length > 0 ? `Related queries:\n${relatedQueries.map(q => `- ${q}`).join('\n')}\n` : ''}

Requirements:
- Questions should be ones that real people would search for on Google
- Target featured snippet / "People Also Ask" style questions
- Mix of definitional ("What is..."), practical ("How to..."), and comparative ("What's the difference between...") questions
- Keep questions concise and natural-sounding
- Each question should be answerable in 2-4 sentences for schema markup

Format as JSON with:
- faqQuestions: array of { question, targetKeyword, searchIntent }`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are an SEO expert generating FAQ questions optimized for featured snippets and FAQ schema.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.6,
        response_format: { type: 'json_object' }
      });

      const result = JSON.parse(response.choices[0].message.content);
      return result.faqQuestions || [];
    } catch (error) {
      console.error('Error generating FAQ questions:', error.message);
      return [];
    }
  }

  /**
   * Analyze reference articles for style and structure
   */
  async analyzeReferenceArticles() {
    try {
      const analyses = [];

      for (const url of this.config.referenceBlogUrls) {
        try {
          const response = await axios.get(url, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 15000
          });

          const $ = cheerio.load(response.data);

          // Extract article content (adjust selectors as needed)
          const title = $('h1').first().text().trim();
          const headings = [];

          $('h2, h3').each((i, elem) => {
            headings.push({
              level: elem.name,
              text: $(elem).text().trim()
            });
          });

          const paragraphs = $('p').length;
          const lists = $('ul, ol').length;

          analyses.push({
            url,
            title,
            headings: headings.slice(0, 10),
            paragraphCount: paragraphs,
            listCount: lists
          });
        } catch (error) {
          console.error(`Error analyzing ${url}:`, error.message);
        }
      }

      // Use AI to extract style patterns
      if (analyses.length > 0) {
        const stylePatterns = await this.extractStylePatterns(analyses);
        return { analyses, stylePatterns };
      }

      return { analyses, stylePatterns: {} };
    } catch (error) {
      console.error('Error analyzing reference articles:', error.message);
      return { analyses: [], stylePatterns: {} };
    }
  }

  /**
   * Extract style patterns from analyzed articles
   */
  async extractStylePatterns(analyses) {
    try {
      const analysesText = JSON.stringify(analyses, null, 2);

      const prompt = `Analyze these Rezo.ai blog articles and extract common style patterns:

${analysesText}

Identify:
1. Common heading structures (H2/H3 patterns)
2. Typical article length and section count
3. Writing tone indicators
4. Content organization patterns
5. Use of lists vs paragraphs

Format as JSON with keys: headingPatterns, articleLength, tone, organization, formatting`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are a content analyst identifying writing patterns.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.4,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('Error extracting style patterns:', error.message);
      return {};
    }
  }
}

module.exports = ResearchModule;
