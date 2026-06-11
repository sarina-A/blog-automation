const { OpenAI } = require('openai');

/**
 * Article Module
 * Writes complete blog articles following Rezo.ai's style guide and specifications.
 */
class ArticleModule {
  constructor(topic, researchData, outline, config) {
    this.topic = topic;
    this.researchData = researchData;
    this.outline = outline;
    this.config = config;
    this.openai = new OpenAI({ apiKey: config.openaiApiKey });
  }

  /**
   * Write the complete article
   */
  async write() {
    try {
      const article = {
        headline: this.selectBestHeadline(),
        metaDescription: this.outline.metaDescription,
        seoMetadata: this.outline.seoMetadata || {},
        introduction: await this.writeIntroduction(),
        sections: await this.writeSections(),
        faq: await this.writeFAQ(),
        conclusion: await this.writeConclusion(),
        metadata: {
          wordCount: 0,
          readingTime: 0,
          internalLinksCount: 0,
          statisticsCount: 0,
          timestamp: new Date().toISOString()
        }
      };

      // Calculate metadata
      article.metadata = this.calculateMetadata(article);

      // Final quality/SEO review pass
      console.log('  Running final SEO review pass...');
      article.reviewNotes = await this.reviewAndOptimize(article);

      return article;
    } catch (error) {
      console.error('Error writing article:', error.message);
      throw error;
    }
  }

  /**
   * Select the best headline from options
   */
  selectBestHeadline() {
    if (this.outline.headlines && this.outline.headlines.length > 0) {
      // Select the headline with highest SEO score, or first one
      const sorted = [...this.outline.headlines].sort((a, b) =>
        (b.seoScore || 0) - (a.seoScore || 0)
      );
      return sorted[0].headline;
    }
    return this.topic;
  }

  /**
   * Write the introduction section
   */
  async writeIntroduction() {
    try {
      const introOutline = this.outline.introduction;
      const statisticsData = this.researchData.statistics || {};
      const statistics = statisticsData.items || statisticsData;
      const firstStat = Array.isArray(statistics) ? statistics[0] : null;
      const keywords = this.researchData.keywords || {};
      const primaryKeyword = keywords.primaryKeyword || this.topic;

      const prompt = `Write a compelling introduction for a blog article with the headline: "${this.selectBestHeadline()}"

Outline to follow:
${JSON.stringify(introOutline, null, 2)}

${firstStat ? `Opening statistic to incorporate: "${firstStat.statistic}"
Format the citation as: Statistic—**${firstStat.source}**` : ''}

Target keywords to naturally incorporate:
- Primary: "${primaryKeyword}"

Writing guidelines:
- Target audience: CX leaders, C-suite executives, contact center heads
- Tone: Professional but conversational - accessible yet authoritative
- Style: Short paragraphs (2-4 sentences), clear and engaging
- Length: 200-250 words (3-4 paragraphs)
- Start with a hook that grabs attention
- Establish the problem/context clearly
- Hint at the value the article provides
- Set expectations for what readers will learn
- CITATION FORMAT: When citing statistics, use this exact format: Statistic—**SOURCE** (e.g., "85% of interactions will be automated by 2025—**Gartner**")

DO NOT use jargon without explanation. Write like you're having a conversation with an intelligent executive.

Return ONLY the written introduction text, properly formatted with paragraph breaks.`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: 'You are an expert B2B content writer specializing in customer experience and contact center topics. You write in a conversational yet professional tone that resonates with C-suite executives.'
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7
      });

      return response.choices[0].message.content.trim();
    } catch (error) {
      console.error('Error writing introduction:', error.message);
      return '';
    }
  }

  /**
   * Write all main sections
   */
  async writeSections() {
    const sections = this.outline.sections || [];
    const writtenSections = [];

    for (let i = 0; i < sections.length; i++) {
      const section = sections[i];
      console.log(`  Writing section ${i + 1}/${sections.length}: ${section.h2Heading}`);

      const writtenSection = await this.writeSection(section, i, writtenSections);
      writtenSections.push(writtenSection);

      // Add a small delay to avoid rate limiting
      await this.delay(500);
    }

    return writtenSections;
  }

  /**
   * Write a single section with keyword targeting, contextual links, and prior section awareness
   */
  async writeSection(sectionOutline, index, previousSections) {
    try {
      const statisticsData = this.researchData.statistics || {};
      const statistics = Array.isArray(statisticsData) ? statisticsData : (statisticsData.items || []);
      const internalLinks = this.researchData.internalLinks || [];
      const keywords = this.researchData.keywords || {};
      const primaryKeyword = keywords.primaryKeyword || this.topic;

      // Section-specific target keywords from the outline
      const sectionKeywords = sectionOutline.targetKeywords || sectionOutline.seoKeywords || [];

      // Build prior sections context for coherence
      const priorContext = previousSections.length > 0
        ? previousSections.map(s => `- "${s.heading}": covered ${s.content.split(/\s+/).length} words`).join('\n')
        : 'This is the first section.';

      const prompt = `Write a comprehensive section for a blog article about "${this.topic}".

Section outline:
H2: ${sectionOutline.h2Heading}
H3 Subheadings: ${(sectionOutline.h3Subheadings || []).join(', ')}
Key points to cover: ${(sectionOutline.keyPoints || []).join(', ')}

TARGET KEYWORDS for this section (incorporate naturally):
- Primary: "${primaryKeyword}"
- Section-specific: ${sectionKeywords.join(', ') || 'none specified'}

Previously written sections (for coherence—avoid repeating what's already covered):
${priorContext}

${statistics.length > 0 ? `
Available statistics (use any that are relevant to THIS section's topic):
${statistics.map(s => `- "${s.statistic}"—**${s.source}**${s.confidence ? ` [confidence: ${s.confidence}]` : ''}`).join('\n')}
` : ''}

${internalLinks.length > 0 ? `
Available internal links (include ONLY those that are contextually relevant to this section):
${internalLinks.map(l => `- ${l.title}: ${l.url}`).join('\n')}
` : ''}

${sectionOutline.rezoIntegrationOpportunity ? `
Rezo.ai integration: ${sectionOutline.rezoIntegrationOpportunity}
` : ''}

Writing guidelines:
- Target word count: ${sectionOutline.estimatedWordCount || 250} words
- Use H2 for main heading, H3 for subheadings
- Short paragraphs (2-4 sentences each)
- Include bullet points where appropriate for lists or key takeaways
- Write conversationally but maintain professionalism
- Avoid jargon dumps - explain technical terms
- Provide practical insights and real-world applications
- If mentioning Rezo.ai, do so naturally (e.g., "Modern platforms like Rezo.ai enable...")
- CITATION FORMAT: When citing statistics, use this exact format: Statistic—**SOURCE** (e.g., "85% of interactions will be automated—**Gartner**"). Do NOT use parenthetical citations.
- INTERNAL LINKS: Only include links that genuinely fit the content of this section. Do not force links. Format as: [anchor text](URL)

Return the section content with proper markdown formatting (## for H2, ### for H3).`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: 'You are an expert B2B content writer specializing in customer experience and contact center topics. You write in a conversational yet professional tone. You naturally weave in SEO keywords without keyword stuffing.'
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7
      });

      return {
        heading: sectionOutline.h2Heading,
        content: response.choices[0].message.content.trim()
      };
    } catch (error) {
      console.error(`Error writing section ${sectionOutline.h2Heading}:`, error.message);
      return {
        heading: sectionOutline.h2Heading,
        content: `## ${sectionOutline.h2Heading}\n\n[Error generating section content]`
      };
    }
  }

  /**
   * Write the conclusion section
   */
  async writeConclusion() {
    try {
      const conclusionOutline = this.outline.conclusion;

      const prompt = `Write a compelling conclusion for a blog article about "${this.topic}".

Outline to follow:
${JSON.stringify(conclusionOutline, null, 2)}

Writing guidelines:
- Length: 150-200 words (2-3 paragraphs)
- Summarize key takeaways without being repetitive
- Look toward the future or next steps
- Include a strong, natural call-to-action
- End on an inspiring or thought-provoking note
- Tone: Professional, authoritative, action-oriented

The CTA should naturally lead readers to:
- Explore Rezo.ai's solutions
- Schedule a demo
- Learn more about how Rezo.ai can help

Make the CTA feel like a natural next step, not a sales pitch.

Return ONLY the written conclusion text, properly formatted with paragraph breaks.`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: 'You are an expert B2B content writer specializing in customer experience topics.'
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7
      });

      return response.choices[0].message.content.trim();
    } catch (error) {
      console.error('Error writing conclusion:', error.message);
      return '';
    }
  }

  /**
   * Write FAQ section with schema-friendly Q&A pairs
   */
  async writeFAQ() {
    try {
      const faqOutline = this.outline.faq || [];
      if (faqOutline.length === 0) return '';

      const keywords = this.researchData.keywords || {};
      const primaryKeyword = keywords.primaryKeyword || this.topic;

      const prompt = `Write a FAQ section for a blog article about "${this.topic}".

FAQ outline:
${faqOutline.map((faq, i) => `${i + 1}. Q: ${faq.question}\n   Answer outline: ${faq.answerOutline || 'Provide a concise, helpful answer'}\n   Target keyword: ${faq.targetKeyword || primaryKeyword}`).join('\n\n')}

Requirements:
- Format as an H2 "Frequently Asked Questions" section
- Each question as an H3 heading
- Each answer should be 2-4 concise sentences
- Answers should be self-contained (could appear as a featured snippet on their own)
- Naturally incorporate target keywords
- Write in a helpful, authoritative tone
- CITATION FORMAT: If referencing statistics, use: Statistic—**SOURCE**

Return the complete FAQ section in markdown format starting with ## Frequently Asked Questions`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: 'You are an expert content writer creating FAQ sections optimized for Google FAQ schema and featured snippets.'
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.6
      });

      return response.choices[0].message.content.trim();
    } catch (error) {
      console.error('Error writing FAQ:', error.message);
      return '';
    }
  }

  /**
   * Final review pass: checks keyword density, readability, link count, coherence
   */
  async reviewAndOptimize(article) {
    try {
      const keywords = this.researchData.keywords || {};
      const primaryKeyword = keywords.primaryKeyword || this.topic;
      const internalLinks = this.researchData.internalLinks || [];

      const fullText = [
        article.introduction,
        ...article.sections.map(s => s.content),
        article.faq || '',
        article.conclusion
      ].join('\n\n');

      const prompt = `Review this complete blog article for SEO quality and content coherence. Provide actionable feedback.

ARTICLE HEADLINE: ${article.headline}
PRIMARY KEYWORD: "${primaryKeyword}"
TARGET INTERNAL LINK COUNT: ${internalLinks.length} available links

FULL ARTICLE TEXT:
${fullText.substring(0, 12000)}

Review for:
1. KEYWORD DENSITY: How many times does the primary keyword "${primaryKeyword}" appear? Is it in the first 100 words? Is density between 1-2%?
2. READABILITY: Are paragraphs short? Is the tone conversational? Any jargon that's unexplained?
3. INTERNAL LINKS: How many internal links are present? Are they naturally placed?
4. COHERENCE: Does the article flow logically? Are there repetitive sections? Do sections reference each other?
5. CITATION FORMAT: Are statistics formatted as "Statistic—**SOURCE**"? Flag any that use parenthetical format.
6. FAQ PRESENCE: Is there a FAQ section? Does it have 4-5 questions?

Format as JSON with:
- keywordCount: number of times primary keyword appears
- keywordInFirst100Words: boolean
- estimatedKeywordDensity: string (e.g., "1.5%")
- internalLinkCount: number
- readabilityScore: "good" | "needs_improvement"
- coherenceScore: "good" | "needs_improvement"
- citationFormatCorrect: boolean
- hasFAQ: boolean
- issues: array of specific issues found
- suggestions: array of improvement suggestions`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are an SEO editor reviewing a blog article for quality and optimization. Be specific and actionable in your feedback.'
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('Error in review pass:', error.message);
      return { error: 'Review pass failed', issues: [], suggestions: [] };
    }
  }

  /**
   * Calculate article metadata
   */
  calculateMetadata(article) {
    // Count words
    const fullText = [
      article.introduction,
      ...article.sections.map(s => s.content),
      article.faq || '',
      article.conclusion
    ].join(' ');

    const wordCount = fullText.split(/\s+/).length;
    const readingTime = Math.ceil(wordCount / 200); // 200 words per minute

    // Count internal links (both old [INTERNAL LINK:] format and new markdown link format)
    const oldFormatLinks = (fullText.match(/\[INTERNAL LINK:/g) || []).length;
    const markdownLinks = (fullText.match(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g) || []).length;
    const internalLinksCount = oldFormatLinks + markdownLinks;

    // Count statistics (both old "(Source:" format and new "—**SOURCE**" format)
    const oldFormatStats = (fullText.match(/\(Source:/g) || []).length;
    const newFormatStats = (fullText.match(/—\*\*[^*]+\*\*/g) || []).length;
    const statisticsCount = oldFormatStats + newFormatStats;

    // Check for FAQ section
    const hasFAQ = (article.faq || '').length > 0;

    return {
      wordCount,
      readingTime,
      internalLinksCount,
      statisticsCount,
      hasFAQ,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Utility: Delay function
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = ArticleModule;
