# Quick Start Guide

Get your first blog article generated in minutes using Claude Code!

## Setup (One-Time)

**No installation required!** The system uses Claude Code's built-in capabilities. No API keys, no dependencies.

## Generate Your First Article

### Step 1: Run the generator

```bash
node blog-generator.js "AI in Customer Service"
```

### Step 2: Tell Claude Code to generate

After running the script, tell Claude Code:
```
Generate a Rezo.ai blog article about 'AI in Customer Service'
```

That's it! Claude will:
- ✅ Research the topic
- ✅ Find internal links
- ✅ Gather statistics
- ✅ Create outline
- ✅ Write complete 2500-word article

## Output Location

Each topic gets its own organized folder in `output/`:

```
output/
└── ai-in-customer-service/
    ├── config.json       - Configuration
    ├── research.md       - Research findings
    ├── outline.md        - Article structure
    └── article.md        - Final article
```

## What to Do Next

1. **Review the outline** to ensure it matches your needs
2. **Read the article** and make any necessary edits
3. **Convert to Word format:**
   ```bash
   node convert-to-docx.js output/[topic-name]/article.md
   ```
4. **Verify statistics** and citations are accurate
5. **Check internal links** are still valid
6. **Process through SEO tools** before publishing

## Need Help?

- See `README.md` for detailed documentation
- Each blog folder contains a `config.json` with metadata

## Example Topics

```bash
node blog-generator.js "Contact Center Automation ROI"
node blog-generator.js "Best Practices for Customer Experience"
node blog-generator.js "How to Improve First Call Resolution"
node blog-generator.js "AI Chatbots vs Human Agents"
```

Each topic will be saved in its own folder:
- `output/contact-center-automation-roi/`
- `output/best-practices-for-customer-experience/`
- `output/how-to-improve-first-call-resolution/`
- `output/ai-chatbots-vs-human-agents/`

---

**Happy writing! 🚀**
