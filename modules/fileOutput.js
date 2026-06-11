const fs = require('fs').promises;
const path = require('path');
const { Document, Paragraph, TextRun, HeadingLevel, AlignmentType, ExternalHyperlink } = require('docx');
const { Packer } = require('docx');

/**
 * File Output Module
 * Generates output files in various formats (Markdown, DOCX)
 */
class FileOutputModule {
  constructor(outputDir) {
    this.outputDir = outputDir;
  }

  /**
   * Generate research findings file (Markdown)
   */
  async generateResearchFile(topicSlug, researchData) {
    try {
      const content = this.formatResearchMarkdown(researchData);
      const filePath = path.join(this.outputDir, `${topicSlug}-research.md`);

      await fs.writeFile(filePath, content, 'utf8');
      return filePath;
    } catch (error) {
      console.error('Error generating research file:', error.message);
      throw error;
    }
  }

  /**
   * Generate outline file (Markdown)
   */
  async generateOutlineFile(topicSlug, outline) {
    try {
      const content = this.formatOutlineMarkdown(outline);
      const filePath = path.join(this.outputDir, `${topicSlug}-outline.md`);

      await fs.writeFile(filePath, content, 'utf8');
      return filePath;
    } catch (error) {
      console.error('Error generating outline file:', error.message);
      throw error;
    }
  }

  /**
   * Generate article DOCX file
   */
  async generateArticleDocx(topicSlug, article) {
    try {
      const doc = this.createArticleDocument(article);
      const filePath = path.join(this.outputDir, `${topicSlug}-article.docx`);

      const buffer = await Packer.toBuffer(doc);
      await fs.writeFile(filePath, buffer);

      return filePath;
    } catch (error) {
      console.error('Error generating article DOCX:', error.message);
      throw error;
    }
  }

  /**
   * Format research data as Markdown
   */
  formatResearchMarkdown(data) {
    let md = `# Research Findings\n\n`;
    md += `**Topic:** ${data.timestamp}\n`;
    md += `**Generated:** ${new Date(data.timestamp).toLocaleString()}\n\n`;

    md += `---\n\n`;

    // Competitive Content Analysis
    md += `## Competitive Content Analysis\n\n`;
    const analysis = data.contentAnalysis || data.topArticles || {};

    if (analysis.commonAngles && analysis.commonAngles.length > 0) {
      md += `### Common Angles in Existing Content\n`;
      analysis.commonAngles.forEach(a => {
        md += `- **${a.angle || a}:** ${a.description || ''}\n`;
      });
      md += `\n`;
    }

    if (analysis.contentGaps && analysis.contentGaps.length > 0) {
      md += `### Content Gaps (Opportunities)\n`;
      analysis.contentGaps.forEach(g => {
        md += `- **${g.gap || g}:** ${g.opportunity || ''} ${g.whyItMatters ? `— _${g.whyItMatters}_` : ''}\n`;
      });
      md += `\n`;
    }

    if (analysis.audienceGaps && analysis.audienceGaps.length > 0) {
      md += `### Audience Gaps\n`;
      analysis.audienceGaps.forEach(a => {
        md += `- **${a.segment || a}:** ${a.opportunity || ''}\n`;
      });
      md += `\n`;
    }

    if (analysis.formatOpportunities && analysis.formatOpportunities.length > 0) {
      md += `### Format Opportunities\n`;
      analysis.formatOpportunities.forEach(f => {
        md += `- **${f.format || f}:** ${f.whyUnderserved || ''}\n`;
      });
      md += `\n`;
    }

    if (!analysis.commonAngles && !analysis.contentGaps && !Array.isArray(analysis)) {
      md += `No competitive analysis data.\n\n`;
    }

    // Keywords
    md += `## Keyword Research\n\n`;
    if (data.keywords) {
      md += `### Primary Keyword\n${data.keywords.primaryKeyword || 'N/A'}\n\n`;

      if (data.keywords.longTailKeywords && data.keywords.longTailKeywords.length > 0) {
        md += `### Long-Tail Keywords\n`;
        data.keywords.longTailKeywords.forEach(kw => {
          const keyword = typeof kw === 'string' ? kw : kw.keyword;
          const intent = typeof kw === 'object' ? kw.searchIntent : '';
          md += `- ${keyword}${intent ? ` (${intent})` : ''}\n`;
        });
        md += `\n`;
      }

      if (data.keywords.questionKeywords && data.keywords.questionKeywords.length > 0) {
        md += `### Question-Based Keywords\n`;
        data.keywords.questionKeywords.forEach(kw => {
          md += `- ${kw}\n`;
        });
        md += `\n`;
      }

      if (data.keywords.relatedQueries && data.keywords.relatedQueries.length > 0) {
        md += `### Related Queries\n`;
        data.keywords.relatedQueries.forEach(query => {
          md += `- ${query}\n`;
        });
        md += `\n`;
      }

      if (data.keywords.lsiKeywords && data.keywords.lsiKeywords.length > 0) {
        md += `### LSI Keywords\n`;
        data.keywords.lsiKeywords.forEach(kw => {
          md += `- ${kw}\n`;
        });
        md += `\n`;
      }
    }

    // Internal Links
    md += `## Internal Linking Opportunities\n\n`;
    if (data.internalLinks && data.internalLinks.length > 0) {
      data.internalLinks.forEach((link, i) => {
        md += `${i + 1}. **[${link.title}](${link.url})**\n`;
        md += `   - Slug: ${link.slug}\n\n`;
      });
    } else {
      md += `No internal links found.\n\n`;
    }

    // Statistics
    md += `## Industry Statistics\n\n`;
    const statsData = data.statistics || {};
    const statsItems = statsData.items || (Array.isArray(statsData) ? statsData : []);
    const statsDisclaimer = statsData.disclaimer || '';

    if (statsDisclaimer) {
      md += `> **⚠️ VERIFICATION REQUIRED:** ${statsDisclaimer}\n\n`;
    }

    if (statsItems.length > 0) {
      statsItems.forEach((stat, i) => {
        md += `### ${i + 1}. ${stat.source} (${stat.year})\n`;
        md += `**Statistic:** ${stat.statistic}\n\n`;
        md += `**Context:** ${stat.context || 'N/A'}\n\n`;
        md += `**Confidence:** ${stat.confidence || 'unspecified'}\n\n`;
      });
    } else {
      md += `No statistics found.\n\n`;
    }

    // FAQ Questions
    if (data.faqQuestions && data.faqQuestions.length > 0) {
      md += `## FAQ Questions\n\n`;
      data.faqQuestions.forEach((faq, i) => {
        md += `${i + 1}. **${faq.question || faq}**\n`;
        if (faq.targetKeyword) md += `   - Target keyword: ${faq.targetKeyword}\n`;
        if (faq.searchIntent) md += `   - Search intent: ${faq.searchIntent}\n`;
        md += `\n`;
      });
    }

    // Style Analysis
    if (data.styleAnalysis && data.styleAnalysis.stylePatterns) {
      md += `## Style Analysis\n\n`;
      md += `\`\`\`json\n${JSON.stringify(data.styleAnalysis.stylePatterns, null, 2)}\n\`\`\`\n\n`;
    }

    return md;
  }

  /**
   * Format outline as Markdown
   */
  formatOutlineMarkdown(outline) {
    let md = `# Article Outline\n\n`;
    md += `**Topic:** ${outline.topic}\n`;
    md += `**Generated:** ${new Date(outline.timestamp).toLocaleString()}\n\n`;

    md += `---\n\n`;

    // Headlines
    md += `## Headline Options\n\n`;
    if (outline.headlines && outline.headlines.length > 0) {
      outline.headlines.forEach((h, i) => {
        md += `### Option ${i + 1}: ${h.headline}\n`;
        md += `- **Angle:** ${h.angle || 'N/A'}\n`;
        md += `- **Characters:** ${h.characterCount || 'N/A'}\n`;
        md += `- **SEO Score:** ${h.seoScore || 'N/A'}/10\n\n`;
      });
    }

    // Meta Description
    md += `## Meta Description\n\n`;
    md += `${outline.metaDescription}\n\n`;

    // Introduction
    md += `## Introduction Outline\n\n`;
    if (outline.introduction) {
      md += `**Hook:** ${outline.introduction.hook || 'N/A'}\n\n`;
      md += `**Problem Statement:** ${outline.introduction.problemStatement || 'N/A'}\n\n`;
      md += `**Value Proposition:** ${outline.introduction.valueProposition || 'N/A'}\n\n`;
      md += `**Roadmap:** ${outline.introduction.roadmap || 'N/A'}\n\n`;
      md += `**Estimated Word Count:** ${outline.introduction.estimatedWordCount || 'N/A'}\n\n`;
    }

    // Sections
    md += `## Main Sections\n\n`;
    if (outline.sections && outline.sections.length > 0) {
      outline.sections.forEach((section, i) => {
        md += `### Section ${i + 1}: ${section.h2Heading}\n\n`;

        if (section.h3Subheadings && section.h3Subheadings.length > 0) {
          md += `**H3 Subheadings:**\n`;
          section.h3Subheadings.forEach(h3 => {
            md += `- ${h3}\n`;
          });
          md += `\n`;
        }

        if (section.keyPoints && section.keyPoints.length > 0) {
          md += `**Key Points:**\n`;
          section.keyPoints.forEach(point => {
            md += `- ${point}\n`;
          });
          md += `\n`;
        }

        if (section.statisticsSuggested && section.statisticsSuggested.length > 0) {
          md += `**Statistics to Include:**\n`;
          section.statisticsSuggested.forEach(stat => {
            md += `- ${stat}\n`;
          });
          md += `\n`;
        }

        if (section.rezoIntegrationOpportunity) {
          md += `**Rezo Integration:** ${section.rezoIntegrationOpportunity}\n\n`;
        }

        md += `**Estimated Word Count:** ${section.estimatedWordCount || 250}\n\n`;

        if (section.seoKeywords && section.seoKeywords.length > 0) {
          md += `**SEO Keywords:** ${section.seoKeywords.join(', ')}\n\n`;
        }

        md += `---\n\n`;
      });
    }

    // Conclusion
    md += `## Conclusion Outline\n\n`;
    if (outline.conclusion) {
      if (outline.conclusion.keyTakeaways && outline.conclusion.keyTakeaways.length > 0) {
        md += `**Key Takeaways:**\n`;
        outline.conclusion.keyTakeaways.forEach(takeaway => {
          md += `- ${takeaway}\n`;
        });
        md += `\n`;
      }

      md += `**Future Outlook:** ${outline.conclusion.futureOutlook || 'N/A'}\n\n`;
      md += `**Call-to-Action:** ${outline.conclusion.cta || 'N/A'}\n\n`;
      md += `**Estimated Word Count:** ${outline.conclusion.estimatedWordCount || 'N/A'}\n\n`;
    }

    // FAQ Section
    if (outline.faq && outline.faq.length > 0) {
      md += `## FAQ Section Outline\n\n`;
      outline.faq.forEach((faq, i) => {
        md += `### Q${i + 1}: ${faq.question}\n`;
        md += `**Answer Outline:** ${faq.answerOutline || 'N/A'}\n`;
        md += `**Target Keyword:** ${faq.targetKeyword || 'N/A'}\n\n`;
      });
    }

    // SEO Metadata
    if (outline.seoMetadata && Object.keys(outline.seoMetadata).length > 0) {
      const seo = outline.seoMetadata;
      md += `## SEO Metadata\n\n`;
      if (seo.urlSlug) md += `**URL Slug:** ${seo.urlSlug}\n\n`;
      if (seo.schemaType) md += `**Schema Type:** ${seo.schemaType}\n\n`;
      if (seo.ogTitle) md += `**OG Title:** ${seo.ogTitle}\n\n`;
      if (seo.featuredImageAlt) md += `**Featured Image Alt:** ${seo.featuredImageAlt}\n\n`;
      if (seo.inlineImageAlts && seo.inlineImageAlts.length > 0) {
        md += `**Inline Image Alt Suggestions:**\n`;
        seo.inlineImageAlts.forEach(alt => {
          md += `- ${alt}\n`;
        });
        md += `\n`;
      }
    }

    // Internal Links
    if (outline.internalLinks && outline.internalLinks.length > 0) {
      md += `## Internal Linking Plan\n\n`;
      outline.internalLinks.forEach((link, i) => {
        md += `${i + 1}. **${link.title}**\n`;
        md += `   - URL: ${link.url}\n`;
        md += `   - Anchor: ${link.suggestedAnchorText || link.title}\n`;
        md += `   - Reason: ${link.relevanceReason || 'Related content'}\n\n`;
      });
    }

    return md;
  }

  /**
   * Create article DOCX document
   */
  createArticleDocument(article) {
    const children = [];

    // Add SEO metadata block at top
    const seo = article.seoMetadata || {};
    if (Object.keys(seo).length > 0) {
      children.push(
        new Paragraph({
          text: '--- SEO METADATA ---',
          heading: HeadingLevel.HEADING_2,
          spacing: { after: 200 }
        })
      );
      if (seo.urlSlug) {
        children.push(new Paragraph({ text: `URL Slug: ${seo.urlSlug}`, spacing: { after: 100 } }));
      }
      if (seo.schemaType) {
        children.push(new Paragraph({ text: `Schema Type: ${seo.schemaType}`, spacing: { after: 100 } }));
      }
      if (seo.ogTitle) {
        children.push(new Paragraph({ text: `OG Title: ${seo.ogTitle}`, spacing: { after: 100 } }));
      }
      if (seo.featuredImageAlt) {
        children.push(new Paragraph({ text: `Featured Image Alt: ${seo.featuredImageAlt}`, spacing: { after: 100 } }));
      }
      if (seo.inlineImageAlts && seo.inlineImageAlts.length > 0) {
        seo.inlineImageAlts.forEach(alt => {
          children.push(new Paragraph({ text: `Inline Image Alt: ${alt}`, spacing: { after: 100 } }));
        });
      }
      children.push(new Paragraph({ text: '---', spacing: { after: 400 } }));
    }

    // Add headline
    children.push(
      new Paragraph({
        text: article.headline,
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 400 }
      })
    );

    // Add meta description as subtitle
    children.push(
      new Paragraph({
        text: `Meta Description: ${article.metaDescription}`,
        italics: true,
        spacing: { after: 400 }
      })
    );

    // Add metadata
    children.push(
      new Paragraph({
        text: `Word Count: ${article.metadata.wordCount} | Reading Time: ${article.metadata.readingTime} min | Internal Links: ${article.metadata.internalLinksCount} | Statistics: ${article.metadata.statisticsCount} | FAQ: ${article.metadata.hasFAQ ? 'Yes' : 'No'}`,
        spacing: { after: 600 }
      })
    );

    // Add introduction
    this.addMarkdownParagraphs(children, article.introduction);

    // Add sections
    if (article.sections && article.sections.length > 0) {
      article.sections.forEach(section => {
        this.addMarkdownParagraphs(children, section.content);
      });
    }

    // Add FAQ section
    if (article.faq) {
      this.addMarkdownParagraphs(children, article.faq);
    }

    // Add conclusion
    this.addMarkdownParagraphs(children, article.conclusion);

    // Add review notes if present
    if (article.reviewNotes && !article.reviewNotes.error) {
      children.push(
        new Paragraph({
          text: '--- REVIEW NOTES ---',
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 600, after: 200 }
        })
      );
      if (article.reviewNotes.issues && article.reviewNotes.issues.length > 0) {
        children.push(new Paragraph({ text: 'Issues:', spacing: { after: 100 } }));
        article.reviewNotes.issues.forEach(issue => {
          children.push(new Paragraph({ text: issue, bullet: { level: 0 }, spacing: { after: 50 } }));
        });
      }
      if (article.reviewNotes.suggestions && article.reviewNotes.suggestions.length > 0) {
        children.push(new Paragraph({ text: 'Suggestions:', spacing: { before: 200, after: 100 } }));
        article.reviewNotes.suggestions.forEach(suggestion => {
          children.push(new Paragraph({ text: suggestion, bullet: { level: 0 }, spacing: { after: 50 } }));
        });
      }
    }

    // Create document
    const doc = new Document({
      sections: [{
        properties: {},
        children: children
      }]
    });

    return doc;
  }

  /**
   * Parse markdown content and add to document
   */
  addMarkdownParagraphs(children, markdownContent) {
    if (!markdownContent) return;

    const lines = markdownContent.split('\n');
    let currentParagraph = [];

    lines.forEach(line => {
      const trimmedLine = line.trim();

      // H2 Heading
      if (trimmedLine.startsWith('## ')) {
        if (currentParagraph.length > 0) {
          children.push(this.createParagraph(currentParagraph.join(' ')));
          currentParagraph = [];
        }
        children.push(
          new Paragraph({
            text: trimmedLine.replace(/^## /, ''),
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 400, after: 200 }
          })
        );
      }
      // H3 Heading
      else if (trimmedLine.startsWith('### ')) {
        if (currentParagraph.length > 0) {
          children.push(this.createParagraph(currentParagraph.join(' ')));
          currentParagraph = [];
        }
        children.push(
          new Paragraph({
            text: trimmedLine.replace(/^### /, ''),
            heading: HeadingLevel.HEADING_3,
            spacing: { before: 300, after: 150 }
          })
        );
      }
      // Bullet point
      else if (trimmedLine.startsWith('- ') || trimmedLine.startsWith('* ')) {
        if (currentParagraph.length > 0) {
          children.push(this.createParagraph(currentParagraph.join(' ')));
          currentParagraph = [];
        }
        children.push(
          new Paragraph({
            text: trimmedLine.replace(/^[-*] /, ''),
            bullet: { level: 0 },
            spacing: { after: 100 }
          })
        );
      }
      // Empty line - paragraph break
      else if (trimmedLine === '') {
        if (currentParagraph.length > 0) {
          children.push(this.createParagraph(currentParagraph.join(' ')));
          currentParagraph = [];
        }
      }
      // Regular text
      else {
        currentParagraph.push(trimmedLine);
      }
    });

    // Add remaining paragraph
    if (currentParagraph.length > 0) {
      children.push(this.createParagraph(currentParagraph.join(' ')));
    }
  }

  /**
   * Create a paragraph with proper formatting
   */
  createParagraph(text) {
    const textRuns = [];

    // Handle internal links [INTERNAL LINK: title]
    const internalLinkRegex = /\[INTERNAL LINK: ([^\]]+)\]/g;
    let lastIndex = 0;
    let match;

    while ((match = internalLinkRegex.exec(text)) !== null) {
      // Add text before the link
      if (match.index > lastIndex) {
        textRuns.push(new TextRun(text.substring(lastIndex, match.index)));
      }

      // Add the internal link marker (will be processed during SEO formatting)
      textRuns.push(new TextRun({
        text: `[INTERNAL LINK: ${match[1]}]`,
        color: '0000FF',
        underline: {}
      }));

      lastIndex = match.index + match[0].length;
    }

    // Add remaining text
    if (lastIndex < text.length) {
      textRuns.push(new TextRun(text.substring(lastIndex)));
    }

    return new Paragraph({
      children: textRuns.length > 0 ? textRuns : [new TextRun(text)],
      spacing: { after: 200 }
    });
  }
}

module.exports = FileOutputModule;
