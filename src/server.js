import express from 'express';
import { DiffEngine } from './diffEngine.js';
import { SimilarityScorer } from './similarity.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const diffEngine = new DiffEngine();
const similarityScorer = new SimilarityScorer();

app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

app.post('/api/diff', async (req, res) => {
  try {
    const { 
      oldText, 
      newText, 
      level = 'word',
      format = 'json',
      includeSimilarity = true,
      similarityOptions = {}
    } = req.body;

    if (oldText === undefined || oldText === null) {
      return res.status(400).json({ 
        error: 'Missing required parameter: oldText' 
      });
    }
    
    if (newText === undefined || newText === null) {
      return res.status(400).json({ 
        error: 'Missing required parameter: newText' 
      });
    }

    const validLevels = ['line', 'word', 'char'];
    if (!validLevels.includes(level)) {
      return res.status(400).json({ 
        error: `Invalid level: ${level}. Valid levels: ${validLevels.join(', ')}` 
      });
    }

    const validFormats = ['json', 'unified', 'html'];
    if (!validFormats.includes(format)) {
      return res.status(400).json({ 
        error: `Invalid format: ${format}. Valid formats: ${validFormats.join(', ')}` 
      });
    }

    const result = {
      metadata: {
        level,
        format,
        oldLength: oldText.length,
        newLength: newText.length,
        timestamp: new Date().toISOString()
      }
    };

    switch (format) {
      case 'unified':
        result.diff = diffEngine.generateUnifiedDiff(oldText, newText);
        break;
      case 'html':
        result.diff = diffEngine.generateHtmlDiff(oldText, newText, level);
        break;
      case 'json':
      default:
        switch (level) {
          case 'line':
            result.diff = diffEngine.compareLines(oldText, newText);
            break;
          case 'word':
            result.diff = diffEngine.compareWords(oldText, newText);
            break;
          case 'char':
            result.diff = diffEngine.compareChars(oldText, newText);
            break;
        }
        break;
    }

    if (includeSimilarity) {
      let similarityResult;
      if (similarityOptions.markdownBlockMode) {
        similarityResult = similarityScorer.scoreWithMarkdownBlocks(oldText, newText, similarityOptions);
      } else {
        similarityResult = similarityScorer.scoreWithMovement(oldText, newText, similarityOptions);
      }
      result.similarity = similarityResult;
    }

    const stats = calculateStats(result.diff, level);
    let effectiveChangeRatio = stats.total > 0 ? (stats.added + stats.removed) / stats.total : 0;
    
    if (result.similarity) {
      if (result.similarity.paragraphAnalysis && result.similarity.paragraphAnalysis.effectiveChangeRatio !== undefined) {
        effectiveChangeRatio = result.similarity.paragraphAnalysis.effectiveChangeRatio;
      } else if (result.similarity.markdownAnalysis && result.similarity.markdownAnalysis.effectiveChangeRatio !== undefined) {
        effectiveChangeRatio = result.similarity.markdownAnalysis.effectiveChangeRatio;
      }
    }
    
    result.statistics = {
      added: stats.added,
      removed: stats.removed,
      unchanged: stats.unchanged,
      changeRatio: stats.total > 0 ? (stats.added + stats.removed) / stats.total : 0,
      effectiveChangeRatio
    };

    res.json(result);
  } catch (error) {
    console.error('Error processing diff request:', error);
    
    if (error.message && error.message.includes('timeout')) {
      return res.status(408).json({
        error: 'Request Timeout',
        message: error.message
      });
    }
    
    res.status(500).json({ 
      error: 'Internal server error',
      message: error.message
    });
  }
});

app.post('/api/similarity', async (req, res) => {
  try {
    const { 
      oldText, 
      newText,
      options = {}
    } = req.body;

    if (oldText === undefined || oldText === null) {
      return res.status(400).json({ 
        error: 'Missing required parameter: oldText' 
      });
    }
    
    if (newText === undefined || newText === null) {
      return res.status(400).json({ 
        error: 'Missing required parameter: newText' 
      });
    }

    let result;
    if (options.markdownBlockMode) {
      result = similarityScorer.scoreWithMarkdownBlocks(oldText, newText, options);
    } else {
      result = similarityScorer.scoreWithMovement(oldText, newText, options);
    }
    
    res.json({
      metadata: {
        oldLength: oldText.length,
        newLength: newText.length,
        timestamp: new Date().toISOString()
      },
      ...result
    });
  } catch (error) {
    console.error('Error processing similarity request:', error);
    
    if (error.message && error.message.includes('timeout')) {
      return res.status(408).json({
        error: 'Request Timeout',
        message: error.message
      });
    }
    
    res.status(500).json({ 
      error: 'Internal server error',
      message: error.message
    });
  }
});

app.post('/api/batch', async (req, res) => {
  try {
    const { 
      pairs, 
      level = 'word', 
      format = 'json', 
      includeSimilarity = true,
      similarityOptions = {}
    } = req.body;

    if (!pairs || !Array.isArray(pairs)) {
      return res.status(400).json({ 
        error: 'Missing or invalid required parameter: pairs (must be an array)' 
      });
    }

    const results = [];
    
    for (const [index, pair] of pairs.entries()) {
      const { oldText, newText, pairSimilarityOptions } = pair;
      
      if (!oldText || !newText) {
        results.push({
          index,
          error: 'Missing oldText or newText in pair'
        });
        continue;
      }

      const effectiveOptions = pairSimilarityOptions 
        ? { ...similarityOptions, ...pairSimilarityOptions }
        : similarityOptions;

      try {
        const diffResult = await processSingleDiff(
          oldText, 
          newText, 
          level, 
          format, 
          includeSimilarity,
          effectiveOptions
        );
        results.push({
          index,
          ...diffResult
        });
      } catch (error) {
        if (error.message && error.message.includes('timeout')) {
          results.push({
            index,
            error: 'Request Timeout',
            message: error.message
          });
        } else {
          results.push({
            index,
            error: error.message
          });
        }
      }
    }

    res.json({
      metadata: {
        totalPairs: pairs.length,
        level,
        format,
        timestamp: new Date().toISOString()
      },
      results
    });
  } catch (error) {
    console.error('Error processing batch request:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      message: error.message
    });
  }
});

async function processSingleDiff(oldText, newText, level, format, includeSimilarity, similarityOptions = {}) {
  const result = {
    metadata: {
      oldLength: oldText.length,
      newLength: newText.length
    }
  };

  switch (format) {
    case 'unified':
      result.diff = diffEngine.generateUnifiedDiff(oldText, newText);
      break;
    case 'html':
      result.diff = diffEngine.generateHtmlDiff(oldText, newText, level);
      break;
    case 'json':
    default:
      switch (level) {
        case 'line':
          result.diff = diffEngine.compareLines(oldText, newText);
          break;
        case 'word':
          result.diff = diffEngine.compareWords(oldText, newText);
          break;
        case 'char':
          result.diff = diffEngine.compareChars(oldText, newText);
          break;
      }
      break;
  }

  if (includeSimilarity) {
    if (similarityOptions.markdownBlockMode) {
      result.similarity = similarityScorer.scoreWithMarkdownBlocks(oldText, newText, similarityOptions);
    } else {
      result.similarity = similarityScorer.scoreWithMovement(oldText, newText, similarityOptions);
    }
  }

  const stats = calculateStats(result.diff, level);
  let effectiveChangeRatio = stats.total > 0 ? (stats.added + stats.removed) / stats.total : 0;
  
  if (result.similarity) {
    if (result.similarity.paragraphAnalysis && result.similarity.paragraphAnalysis.effectiveChangeRatio !== undefined) {
      effectiveChangeRatio = result.similarity.paragraphAnalysis.effectiveChangeRatio;
    } else if (result.similarity.markdownAnalysis && result.similarity.markdownAnalysis.effectiveChangeRatio !== undefined) {
      effectiveChangeRatio = result.similarity.markdownAnalysis.effectiveChangeRatio;
    }
  }
  
  result.statistics = {
    added: stats.added,
    removed: stats.removed,
    unchanged: stats.unchanged,
    changeRatio: stats.total > 0 ? (stats.added + stats.removed) / stats.total : 0,
    effectiveChangeRatio
  };

  return result;
}

function calculateStats(diff, level) {
  if (!diff) {
    return { added: 0, removed: 0, unchanged: 0, total: 0 };
  }

  const added = diff.added ? diff.added.length : 0;
  const removed = diff.removed ? diff.removed.length : 0;
  const unchanged = diff.unchanged ? diff.unchanged.length : 0;

  return {
    added,
    removed,
    unchanged,
    total: added + removed + unchanged
  };
}

app.listen(PORT, () => {
  console.log(`Text Diff API Server running on port ${PORT}`);
  console.log(`Available endpoints:`);
  console.log(`  GET  /health                 - Health check`);
  console.log(`  POST /api/diff               - Compare two texts`);
  console.log(`  POST /api/similarity         - Calculate similarity score`);
  console.log(`  POST /api/batch              - Batch compare multiple text pairs`);
  console.log('');
  console.log('POST /api/diff parameters:');
  console.log('  - oldText: string (required) - Original text');
  console.log('  - newText: string (required) - Modified text');
  console.log('  - level: string (optional)   - Comparison level: "line", "word", "char" (default: "word")');
  console.log('  - format: string (optional)  - Output format: "json", "unified", "html" (default: "json")');
  console.log('  - includeSimilarity: boolean (optional) - Include similarity score (default: true)');
  console.log('  - similarityOptions: object (optional) - Similarity calculation options:');
  console.log('      - markdownBlockMode: boolean - Use Markdown block-level comparison');
  console.log('      - movementThreshold: number - Movement detection threshold (default: 0.9)');
  console.log('      - timeout: number - Timeout in milliseconds (default: 5000)');
  console.log('      - maxLevenshteinLength: number - Max length for full Levenshtein (default: 5000)');
  console.log('      - chunkSize: number - Chunk size for large text (default: 2000)');
  console.log('      - codeLanguagePenalty: number - Code language mismatch penalty (default: 0.85)');
  console.log('      - headingLevelPenalty: number - Heading level mismatch penalty (default: 0.7)');
  console.log('      - listTypePenalty: number - List type mismatch penalty (default: 0.7)');
  console.log('      - markdownBlockWeight: number - Block comparison weight (default: 0.6)');
  console.log('      - textBaseWeight: number - Text base comparison weight (default: 0.4)');
  console.log('      - weightEdit: number - Edit distance weight (default: 0.2)');
  console.log('      - weightJaccard: number - Jaccard similarity weight (default: 0.3)');
  console.log('      - weightCosine: number - Cosine similarity weight (default: 0.3)');
  console.log('      - weightLength: number - Length stability weight (default: 0.2)');
});

export default app;
