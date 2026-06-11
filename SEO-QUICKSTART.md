# SEO Optimizer - Quick Start Guide

## 🚀 3-Step Process

### Step 1: Run the Optimizer

```bash
node seo-optimizer.js output/your-topic/article.md keywords.txt
```

This generates optimization files in `output/your-topic/seo-optimization/`

### Step 2: Tell Claude Code

Copy the command from the output and tell Claude Code:

```
"Please read the file at output/your-topic/seo-optimization/optimization-prompt.txt and optimize the article accordingly. Save the result to output/your-topic/article_optimized.md"
```

### Step 3: Done!

Your SEO-optimized article is ready at `output/your-topic/article_optimized.md`

## 📝 Keywords File Format

Create a `keywords.txt` file:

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

## 🎯 Example Usage

```bash
# 1. After blog generation is complete
node blog-generator.js "AI in Customer Service"
# (Tell Claude to generate the article)

# 2. Prepare your keywords.txt file with target frequencies

# 3. Run SEO optimizer
node seo-optimizer.js output/ai-in-customer-service/article.md keywords.txt

# 4. Tell Claude Code to optimize (use the command from output)

# 5. Convert to DOCX (optional)
node convert-to-docx.js output/ai-in-customer-service/article_optimized.md
```

## 📊 What You Get

The optimizer creates these files:

1. **analysis-report.txt** - Shows which keywords need work
2. **keywords-reference.md** - Easy reference of all keywords
3. **optimization-instructions.md** - Human-readable guide
4. **optimization-prompt.txt** - Complete prompt for Claude

## ✅ Complete Workflow

```
Generate Article → Prepare Keywords → Run Optimizer → Claude Optimizes → Review & Publish
```

## 💡 Pro Tips

- Start with realistic keyword targets
- Review the analysis report before optimizing
- Quality > keyword density
- You can run the optimizer multiple times

## 📖 Full Documentation

See `SEO-OPTIMIZER-README.md` for complete details, advanced usage, and troubleshooting.

---

**Quick Reference:**
- Generate blog: `node blog-generator.js "Topic"`
- Optimize SEO: `node seo-optimizer.js output/topic/article.md keywords.txt`
- Convert to DOCX: `node convert-to-docx.js output/topic/article_optimized.md`
