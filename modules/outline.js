const { OpenAI } = require('openai');

/**
 * Outline Module
 * Generates comprehensive article outlines with headlines, meta descriptions,
 * section structure, and internal linking opportunities.
 */
class OutlineModule {
  constructor(topic, researchData, config) {
    this.topic = topic;
    this.researchData = researchData;
    this.config = config;
    this.openai = new OpenAI({ apiKey: config.openaiApiKey });
  }

  /**
   * Generate comprehensive article outline
   */
  async generate() {
    try {
      // Phase 1: Run independent calls in parallel
      const [headlines, metaDescription, conclusion, seoMetadata] = await Promise.all([
        this.generateHeadlines(),
        this.generateMetaDescription(),
        this.generateConclusion(),
        this.generateSEOMetadata()
      ]);

      // Phase 2: These depend on full research context but not on phase 1
      const [introduction, sections, faq] = await Promise.all([
        this.generateIntroduction(),
        this.generateSections(),
        this.generateFAQ()
      ]);

      const outline = {
        topic: this.topic,
        headlines,
        metaDescription,
        introduction,
        sections,
        faq,
        conclusion,
        seoMetadata,
        internalLinks: this.identifyInternalLinkingOpportunities(),
        timestamp: new Date().toISOString()
      };

      return outline;
    } catch (error) {
      console.error('Error generating outline:', error.message);
      throw error;
    }
  }

  /**
   * Generate 3 compelling headline options
   */
  async generateHeadlines() {
    try {
      const keywords = this.researchData.keywords.primaryKeyword || this.topic;
      const stylePatterns = this.researchData.styleAnalysis?.stylePatterns || {};

      const prompt = `Create 3 compelling, SEO-optimized headline options for a blog article about "${this.topic}".

Context:
- Primary keyword: ${keywords}
- Target audience: CX leaders, C-suite executives, contact center heads from large enterprises
- Style: Professional but conversational, authoritative yet accessible

Requirements:
- Include primary keyword or close variation
- 50-60 characters optimal length
- Create curiosity while being descriptive
- Use power words (Complete, Ultimate, Essential, Proven, etc.)
- Make them specific and actionable

Provide 3 different angles:
1. How-to/Guide angle
2. List/Number angle
3. Thought leadership/Insight angle

Format as JSON with array of objects containing: headline, angle, characterCount, seoScore (1-10)`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: 'You are an expert SEO copywriter specializing in B2B SaaS and customer experience content.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.8,
        response_format: { type: 'json_object' }
      });

      const result = JSON.parse(response.choices[0].message.content);
      return result.headlines || [];
    } catch (error) {
      console.error('Error generating headlines:', error.message);
      return [];
    }
  }

  /**
   * Generate meta description (155 characters)
   */
  async generateMetaDescription() {
    try {
      const keywords = this.researchData.keywords.primaryKeyword || this.topic;

      const prompt = `Write a compelling meta description for a blog article about "${this.topic}".

Requirements:
- Exactly 150-155 characters (strict limit)
- Include primary keyword: "${keywords}"
- Include a call-to-action or benefit
- Make it engaging and click-worthy
- Target audience: CX leaders and executives

Format as JSON with: description, characterCount`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are an SEO expert writing meta descriptions.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        response_format: { type: 'json_object' }
      });

      const result = JSON.parse(response.choices[0].message.content);
      return result.description || '';
    } catch (error) {
      console.error('Error generating meta description:', error.message);
      return '';
    }
  }

  /**
   * Generate introduction outline with hook
   */
  async generateIntroduction() {
    try {
      const statisticsData = this.researchData.statistics || {};
      const statistics = Array.isArray(statisticsData) ? statisticsData : (statisticsData.items || []);
      const stat = statistics[0]?.statistic || '';

      const prompt = `Create a detailed outline for the introduction section of an article about "${this.topic}".

The introduction should:
1. Start with a compelling hook (question, statistic, or bold statement)
2. Establish the problem or context
3. Hint at the solution/value the article provides
4. Set expectations for what readers will learn
5. Be 3-4 paragraphs (200-250 words estimated)

${stat ? `Consider using this statistic: "${stat}"` : ''}

Format as JSON with:
- hook: The opening sentence/question
- problemStatement: The problem or context paragraph
- valueProposition: What readers will gain
- roadmap: Brief overview of article structure
- estimatedWordCount: Target word count`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: 'You are a content strategist outlining article introductions.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('Error generating introduction:', error.message);
      return {};
    }
  }

  /**
   * Generate main section structure (6-8 H2 sections with H3 subheadings)
   */
  async generateSections() {
    try {
      const keywords = this.researchData.keywords || {};
      const contentAnalysis = this.researchData.contentAnalysis || {};

      const primaryKeyword = keywords.primaryKeyword || this.topic;
      const longTailKeywords = (keywords.longTailKeywords || []).map(k => k.keyword || k);
      const lsiKeywords = keywords.lsiKeywords || [];
      const questionKeywords = keywords.questionKeywords || [];
      const allKeywords = [primaryKeyword, ...longTailKeywords, ...lsiKeywords].slice(0, 20);

      const contentGaps = (contentAnalysis.contentGaps || []).map(g => g.gap || g).join(', ');

      const prompt = `Create a comprehensive section outline for an article about "${this.topic}".

PRIMARY KEYWORD: ${primaryKeyword}

ALL AVAILABLE KEYWORDS (distribute across sections):
${allKeywords.map((k, i) => `${i + 1}. ${k}`).join('\n')}

Question-based keywords to consider:
${questionKeywords.map(q => `- ${q}`).join('\n')}

${contentGaps ? `Content gaps to exploit (angles competitors miss):\n${contentGaps}\n` : ''}

Create 6-8 main sections (H2 headings) with:
1. Each H2 should cover a distinct aspect of the topic
2. Include 2-4 H3 subheadings under each H2
3. List 3-5 key points to cover in each section
4. Suggest 1-2 statistics to include (from the research data)
5. Identify opportunities to mention Rezo.ai capabilities
6. Estimate word count for each section
7. IMPORTANT: Assign 1-2 specific target keywords from the list above to each section. Every keyword should be assigned to at least one section.

Sections should flow logically:
- Start with foundational concepts
- Move to deeper insights
- Include practical applications
- End with best practices or future trends

Format as JSON array with objects containing:
- h2Heading: Main section title
- h3Subheadings: Array of subheading titles
- keyPoints: Array of key points to cover
- targetKeywords: Array of 1-2 specific keywords this section should naturally incorporate
- statisticsSuggested: Array of relevant statistics to include
- rezoIntegrationOpportunity: Where to mention Rezo.ai (if applicable)
- estimatedWordCount: Target word count
- seoKeywords: Relevant keywords for this section`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: 'You are a content strategist creating SEO-optimized article structures. Every section must target specific keywords.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        response_format: { type: 'json_object' }
      });

      const result = JSON.parse(response.choices[0].message.content);
      return result.sections || [];
    } catch (error) {
      console.error('Error generating sections:', error.message);
      return [];
    }
  }

  /**
   * Generate conclusion outline with CTA
   */
  async generateConclusion() {
    try {
      const prompt = `Create a detailed outline for the conclusion section of an article about "${this.topic}".

The conclusion should:
1. Summarize key takeaways (3-4 main points)
2. Reinforce the value/benefits discussed
3. Look toward the future or next steps
4. Include a strong call-to-action related to Rezo.ai
5. Be 2-3 paragraphs (150-200 words estimated)

CTA options:
- Schedule a demo of Rezo.ai's platform
- Download a related resource
- Contact for consultation
- Explore Rezo.ai's solutions

Format as JSON with:
- keyTakeaways: Array of 3-4 summary points
- futureOutlook: Brief forward-looking statement
- cta: Call-to-action text and intent
- estimatedWordCount: Target word count`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are a content strategist creating article conclusions.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('Error generating conclusion:', error.message);
      return {};
    }
  }

  /**
   * Generate FAQ section outline (4-5 Q&A pairs for FAQ schema)
   */
  async generateFAQ() {
    try {
      const faqQuestions = this.researchData.faqQuestions || [];
      const keywords = this.researchData.keywords || {};

      const prompt = `Create a FAQ section outline for a blog article about "${this.topic}".

${faqQuestions.length > 0 ? `Research-generated FAQ questions to consider:\n${faqQuestions.map(q => `- ${q.question || q}`).join('\n')}\n` : ''}

Primary keyword: ${keywords.primaryKeyword || this.topic}

Generate 4-5 FAQ Q&A pair outlines that:
1. Target "People Also Ask" style queries
2. Are answerable in 2-4 concise sentences (for FAQ schema markup)
3. Naturally incorporate target keywords
4. Cover different aspects: definition, process, benefits, comparison, implementation
5. Add value beyond what the main article sections already cover

Format as JSON with:
- faqItems: array of { question, answerOutline, targetKeyword }`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are an SEO expert creating FAQ sections optimized for featured snippets and FAQ schema markup.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.6,
        response_format: { type: 'json_object' }
      });

      const result = JSON.parse(response.choices[0].message.content);
      return result.faqItems || [];
    } catch (error) {
      console.error('Error generating FAQ:', error.message);
      return [];
    }
  }

  /**
   * Generate SEO metadata: URL slug, image alt text suggestions, schema type
   */
  async generateSEOMetadata() {
    try {
      const keywords = this.researchData.keywords || {};

      const prompt = `Generate SEO metadata for a blog article about "${this.topic}".

Primary keyword: ${keywords.primaryKeyword || this.topic}

Provide:
1. URL slug suggestion (lowercase, hyphens, concise, keyword-rich)
2. Featured image alt text suggestion (descriptive, includes keyword)
3. 2-3 inline image alt text suggestions for images that might appear in the article
4. Recommended schema type for the article (e.g., Article, BlogPosting, HowTo, FAQPage)
5. Open Graph title (optimized for social sharing, can differ from headline)

Format as JSON with:
- urlSlug: string
- featuredImageAlt: string
- inlineImageAlts: array of strings
- schemaType: string
- ogTitle: string`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are a technical SEO specialist generating metadata for blog content.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.5,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('Error generating SEO metadata:', error.message);
      return {};
    }
  }

  /**
   * Identify internal linking opportunities
   */
  identifyInternalLinkingOpportunities() {
    const internalLinks = this.researchData.internalLinks || [];

    return internalLinks.map(link => ({
      title: link.title,
      url: link.url,
      slug: link.slug,
      suggestedAnchorText: this.generateAnchorText(link.title),
      relevanceReason: `Related to ${this.topic}`
    }));
  }

  /**
   * Generate natural anchor text variations
   */
  generateAnchorText(title) {
    // Simple anchor text generation - could be enhanced
    const variations = [
      title,
      title.toLowerCase(),
      title.replace(/^(a|an|the)\s+/i, '')
    ];

    return variations[0];
  }
}

module.exports = OutlineModule;
