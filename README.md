# Rezo.ai Blog Generator (Claude Code Edition)

A streamlined blog article generation system powered entirely by Claude Code. No external API keys required!

## ✨ Features

- **No API Keys Needed**: Works entirely within Claude Code
- **Comprehensive Research**: Web searches, statistics, internal linking
- **SEO Optimized**: 2000-2500 word articles with proper structure
- **NLP Keyword Optimization**: Automated SEO keyword integration system (NEW!)
- **Industry Statistics**: From Salesforce, Gartner, Forrester, McKinsey, Big 4
- **Internal Links**: Automatically finds relevant Rezo.ai blog articles
- **Professional Tone**: Conversational yet technical for CX leaders and executives

## 🚀 Quick Start

### 1. Run the Generator

```bash
node blog-generator.js "Your Topic Here"
```

### 2. Let Claude Generate

After running the script, tell Claude Code:
```
Generate a Rezo.ai blog article about '[Your Topic]'
```

Claude will automatically:
1. Research the topic with web searches
2. Find internal links from https://www.rezo.ai/our-blogs
3. Gather industry statistics from trusted sources
4. Create a comprehensive outline
5. Write a 2000-2500 word article
6. Generate all output files

## 📋 Examples

```bash
# Multilingual customer support
node blog-generator.js "Multilingual Customer Support"

# AI in contact centers
node blog-generator.js "AI-Powered Contact Center Solutions"

# Customer experience metrics
node blog-generator.js "Essential CX Metrics for 2025"
```

## 📁 Output Files

Each blog topic gets its own folder under `output/`:

```
output/
└── [topic-name]/
    ├── config.json      - Configuration and metadata
    ├── research.md      - Research findings, keywords, statistics
    ├── outline.md       - Article structure and outline
    ├── article.md       - Final 2500-word article (Markdown)
    └── article.docx     - Word document (after conversion)
```

Example for "Multilingual Customer Support":
```
output/
└── multilingual-customer-support/
    ├── config.json
    ├── research.md
    ├── outline.md
    ├── article.md
    └── article.docx
```

### Converting to Word Document

To convert any article to .docx format:

```bash
node convert-to-docx.js output/[topic-name]/article.md
```

Example:
```bash
node convert-to-docx.js output/multilingual-customer-support/article.md
```

The Word document will be saved in the same folder as the markdown file.

## 🎯 SEO Keyword Optimization (NEW!)

After generating your article, optimize it with NLP keywords for better SEO performance:

### Quick Start

```bash
# 1. Create a keywords.txt file with your target keywords and frequencies
# 2. Run the SEO optimizer
node seo-optimizer.js output/[topic-name]/article.md keywords.txt

# 3. Tell Claude Code to optimize (use command from output)
```

### Keywords File Format

```
keyword phrase
current/targetMin-targetMax

agentic ai
29/34-82
generative ai
21/22-43
ai agents
2/11-27
```

### What It Does

- Analyzes current keyword usage in your article
- Identifies which keywords need more or less usage
- Generates optimization instructions for Claude Code
- Maintains your original writing style and quality
- Naturally incorporates keywords without stuffing

### Complete Workflow

```bash
# 1. Generate article
node blog-generator.js "Your Topic"

# 2. Optimize for SEO
node seo-optimizer.js output/your-topic/article.md keywords.txt

# 3. Convert to DOCX
node convert-to-docx.js output/your-topic/article_optimized.md
```

### Learn More

- **Quick Start**: See `SEO-QUICKSTART.md`
- **Full Documentation**: See `SEO-OPTIMIZER-README.md`
- **Template**: Use `keywords-template.txt` for reference

## 📝 Article Specifications

### Writing Style
- **Tone**: Conversational yet technical
- **Audience**: CX leaders, C-suite executives, contact center heads
- **Length**: 2000-2500 words
- **Structure**: 6-8 H2 sections with H3 subheadings

### Content Requirements
- 5-8 industry statistics with proper citations
- 3-5 internal links to Rezo.ai blog articles
- Natural mentions of Rezo.ai platform capabilities
- Short paragraphs (2-4 sentences)
- Bullet points where appropriate

### SEO Optimization
- Primary keyword integration
- Long-tail keyword variations
- Meta description (155 characters)
- Proper heading hierarchy (H1, H2, H3)

## 🎯 Trusted Sources for Statistics

- Salesforce
- McKinsey & Company
- Gartner
- Forrester
- Deloitte
- PwC
- EY (Ernst & Young)
- KPMG

## 🔗 Reference Style Articles

Claude analyzes these Rezo.ai articles for style matching:
- https://www.rezo.ai/our-blogs/complete-guide-to-contact-center-automation
- https://www.rezo.ai/our-blogs/10-key-contact-center-metrics-and-kpi-to-improve-performance
- https://www.rezo.ai/our-blogs/what-is-call-center-quality-assurance
- https://www.rezo.ai/our-blogs/agentic-ai-hyper-personalization

## 💡 How It Works

1. **Simple Coordinator Script**: The Node.js script just validates input and creates the output directory
2. **Claude Code Generates**: You tell Claude Code to generate the blog
3. **Built-in Tools**: Claude uses WebFetch for research and Write for file creation
4. **No External APIs**: Everything runs within Claude Code

## 🛠️ Project Structure

```
Blog Automation/
├── blog-generator.js          # Simple coordinator script
├── package.json               # No dependencies needed
├── README.md                  # This file
├── QUICKSTART.md              # Quick reference guide
└── output/                    # Generated blog articles
    ├── topic-one/
    │   ├── config.json
    │   ├── research.md
    │   ├── outline.md
    │   └── article.md
    └── topic-two/
        ├── config.json
        ├── research.md
        ├── outline.md
        └── article.md
```

## 🎓 Best Practices

1. **Be Specific**: Use clear, specific topic names
2. **Review Content**: Always review and edit generated articles
3. **Verify Statistics**: Double-check statistics and citations
4. **Check Links**: Ensure internal links are still valid
5. **SEO Polish**: Run through your SEO tools before publishing

## 🔄 Workflow

```
Run Script → Tell Claude → Claude Researches → Claude Writes → Files Created
```

## 📞 Support

For issues or questions, consult the QUICKSTART.md guide or check the output configuration file.

## 📄 License

Internal use only - Rezo.ai Content Marketing Team

---

**Powered by Claude Code** 🤖
