import { distance } from 'fastest-levenshtein';

export class SimilarityScorer {
  constructor(options = {}) {
    this.options = {
      ignoreWhitespace: true,
      ignoreCase: true,
      timeout: 5000,
      maxTextLength: 100000,
      chunkSize: 2000,
      maxLevenshteinLength: 5000,
      movementThreshold: 0.9,
      weightEdit: 0.2,
      weightJaccard: 0.3,
      weightCosine: 0.3,
      weightLength: 0.2,
      headingLevelPenalty: 0.7,
      listTypePenalty: 0.7,
      codeLanguagePenalty: 0.85,
      markdownBlockWeight: 0.6,
      textBaseWeight: 0.4,
      ...options
    };
  }

  score(oldText, newText, options = {}) {
    const opts = { ...this.options, ...options };
    const startTime = Date.now();
    
    const oldIsEmpty = oldText === null || oldText === undefined || oldText === '';
    const newIsEmpty = newText === null || newText === undefined || newText === '';
    
    if (oldIsEmpty && newIsEmpty) {
      return this._buildScoreResult(1.0, 1.0, 1.0, 1.0, 1.0, 0, 0, 0, 0);
    }
    if (oldIsEmpty || newIsEmpty) {
      return this._buildScoreResult(0.0, 0.0, 0.0, 0.0, 0.0, 
        oldText ? oldText.length : 0, 
        newText ? newText.length : 0, 0, 0);
    }
    
    let processedOld = oldText;
    let processedNew = newText;
    
    if (opts.ignoreWhitespace) {
      processedOld = processedOld.replace(/\s+/g, ' ').trim();
      processedNew = processedNew.replace(/\s+/g, ' ').trim();
    }
    
    if (opts.ignoreCase) {
      processedOld = processedOld.toLowerCase();
      processedNew = processedNew.toLowerCase();
    }
    
    let editScore, jaccardScore, cosineScore, lengthScore;
    
    const textLength = Math.max(processedOld.length, processedNew.length);
    
    if (textLength <= opts.maxLevenshteinLength) {
      editScore = this._levenshteinScore(processedOld, processedNew);
    } else {
      editScore = this._chunkedEditScore(processedOld, processedNew, opts);
    }
    
    jaccardScore = this._jaccardScore(processedOld, processedNew);
    cosineScore = this._cosineSimilarity(processedOld, processedNew);
    lengthScore = this._lengthStabilityScore(processedOld, processedNew);
    
    const finalScore = 
      editScore * opts.weightEdit +
      jaccardScore * opts.weightJaccard +
      cosineScore * opts.weightCosine +
      lengthScore * opts.weightLength;
    
    const oldTokens = this._tokenize(processedOld);
    const newTokens = this._tokenize(processedNew);
    
    return this._buildScoreResult(
      finalScore,
      editScore,
      jaccardScore,
      cosineScore,
      lengthScore,
      oldText.length,
      newText.length,
      oldTokens.length,
      newTokens.length
    );
  }

  _chunkedEditScore(oldText, newText, opts) {
    const chunkSize = opts.chunkSize;
    
    if (oldText.length <= chunkSize && newText.length <= chunkSize) {
      return this._levenshteinScore(oldText, newText);
    }
    
    const oldChunks = this._chunkText(oldText, chunkSize);
    const newChunks = this._chunkText(newText, chunkSize);
    
    let totalSimilarity = 0;
    let totalWeight = 0;
    
    const maxChunks = Math.max(oldChunks.length, newChunks.length);
    
    for (let i = 0; i < maxChunks; i++) {
      const oldChunk = oldChunks[i] || '';
      const newChunk = newChunks[i] || '';
      
      const weight = Math.max(oldChunk.length, newChunk.length);
      if (weight > 0) {
        const similarity = this._levenshteinScore(oldChunk, newChunk);
        totalSimilarity += similarity * weight;
        totalWeight += weight;
      }
    }
    
    return totalWeight > 0 ? totalSimilarity / totalWeight : 0;
  }

  _chunkText(text, chunkSize) {
    const chunks = [];
    for (let i = 0; i < text.length; i += chunkSize) {
      chunks.push(text.substring(i, i + chunkSize));
    }
    return chunks;
  }

  _buildScoreResult(score, editSimilarity, jaccardSimilarity, cosineSimilarity, 
                    lengthStability, oldLength, newLength, oldWords, newWords) {
    return {
      score: Math.min(1.0, Math.max(0.0, score)),
      components: {
        editSimilarity,
        jaccardSimilarity,
        cosineSimilarity,
        lengthStability
      },
      details: {
        oldLength,
        newLength,
        oldWords,
        newWords
      }
    };
  }

  _levenshteinScore(oldText, newText) {
    if (oldText === newText) return 1.0;
    if (oldText.length === 0 || newText.length === 0) return 0.0;
    
    const dist = distance(oldText, newText);
    const maxLength = Math.max(oldText.length, newText.length);
    
    return 1.0 - (dist / maxLength);
  }

  _tokenize(text, ignoreCase = false) {
    let processed = text;
    if (ignoreCase) {
      processed = processed.toLowerCase();
    }
    return processed
      .split(/[\s,.\?!;:'"()\[\]{}<>\/\\@#$%^&*_+=|`~\-]+/)
      .filter(token => token.length > 0);
  }

  _jaccardScore(oldText, newText) {
    const oldTokens = new Set(this._tokenize(oldText));
    const newTokens = new Set(this._tokenize(newText));
    
    if (oldTokens.size === 0 && newTokens.size === 0) return 1.0;
    if (oldTokens.size === 0 || newTokens.size === 0) return 0.0;
    
    let intersection = 0;
    for (const token of oldTokens) {
      if (newTokens.has(token)) {
        intersection++;
      }
    }
    
    const union = oldTokens.size + newTokens.size - intersection;
    return intersection / union;
  }

  _cosineSimilarity(oldText, newText) {
    const oldTokens = this._tokenize(oldText);
    const newTokens = this._tokenize(newText);
    
    if (oldTokens.length === 0 && newTokens.length === 0) return 1.0;
    if (oldTokens.length === 0 || newTokens.length === 0) return 0.0;
    
    const oldFreq = this._getTermFrequency(oldTokens);
    const newFreq = this._getTermFrequency(newTokens);
    
    let dotProduct = 0;
    let oldMagnitude = 0;
    let newMagnitude = 0;
    
    const allTerms = new Set([...Object.keys(oldFreq), ...Object.keys(newFreq)]);
    
    for (const term of allTerms) {
      const oldVal = oldFreq[term] || 0;
      const newVal = newFreq[term] || 0;
      
      dotProduct += oldVal * newVal;
      oldMagnitude += oldVal * oldVal;
      newMagnitude += newVal * newVal;
    }
    
    const magnitudeProduct = Math.sqrt(oldMagnitude) * Math.sqrt(newMagnitude);
    
    if (magnitudeProduct === 0) return 0.0;
    
    return dotProduct / magnitudeProduct;
  }

  _lengthStabilityScore(oldText, newText) {
    if (oldText.length === 0 && newText.length === 0) return 1.0;
    if (oldText.length === 0 || newText.length === 0) return 0.0;
    
    const minLength = Math.min(oldText.length, newText.length);
    const maxLength = Math.max(oldText.length, newText.length);
    
    return minLength / maxLength;
  }

  _getTermFrequency(tokens) {
    const freq = {};
    for (const token of tokens) {
      freq[token] = (freq[token] || 0) + 1;
    }
    return freq;
  }

  _checkTimeout(startTime, opts) {
    if (Date.now() - startTime > opts.timeout) {
      throw new Error(`Operation timeout (${opts.timeout}ms)`);
    }
  }

  scoreWithMovement(oldText, newText, options = {}) {
    const opts = { ...this.options, ...options };
    const startTime = Date.now();
    
    const oldParagraphs = this._splitParagraphs(oldText);
    const newParagraphs = this._splitParagraphs(newText);
    
    this._checkTimeout(startTime, opts);
    
    const baseScore = this.score(oldText, newText, opts);
    
    this._checkTimeout(startTime, opts);
    
    const movementAnalysis = this._analyzeParagraphMovement(oldParagraphs, newParagraphs, opts, startTime);
    
    return {
      ...baseScore,
      components: {
        ...baseScore.components,
        movementSimilarity: movementAnalysis.movementScore
      },
      paragraphAnalysis: {
        oldParagraphs: oldParagraphs.length,
        newParagraphs: newParagraphs.length,
        movedParagraphs: movementAnalysis.movedParagraphs,
        deletedParagraphs: movementAnalysis.deletedParagraphs,
        addedParagraphs: movementAnalysis.addedParagraphs,
        unchangedParagraphs: movementAnalysis.unchangedParagraphs,
        effectiveChangeRatio: movementAnalysis.effectiveChangeRatio
      }
    };
  }

  _splitParagraphs(text) {
    return text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
  }

  _analyzeParagraphMovement(oldParagraphs, newParagraphs, opts, startTime) {
    const oldCount = oldParagraphs.length;
    const newCount = newParagraphs.length;
    
    const oldNormalized = oldParagraphs.map(p => this._normalizeParagraph(p, opts));
    const newNormalized = newParagraphs.map(p => this._normalizeParagraph(p, opts));
    
    const oldUsed = new Set();
    const newUsed = new Set();
    const matches = [];
    
    const threshold = opts.movementThreshold || 0.9;
    
    for (let i = 0; i < oldCount; i++) {
      this._checkTimeout(startTime, opts);
      
      for (let j = 0; j < newCount; j++) {
        this._checkTimeout(startTime, opts);
        
        if (oldUsed.has(i) || newUsed.has(j)) continue;
        
        const similarity = this._paragraphSimilarity(oldNormalized[i], newNormalized[j]);
        if (similarity >= threshold) {
          matches.push({ oldIndex: i, newIndex: j, similarity });
          oldUsed.add(i);
          newUsed.add(j);
        }
      }
    }
    
    matches.sort((a, b) => a.oldIndex - b.oldIndex);
    
    const { movedIndices, unchangedIndices } = this._detectTrueMovement(matches);
    
    const movedParagraphs = [];
    const unchangedParagraphs = [];
    
    for (const match of matches) {
      if (movedIndices.has(match.oldIndex)) {
        movedParagraphs.push({
          originalIndex: match.oldIndex,
          newIndex: match.newIndex,
          similarity: match.similarity,
          content: newParagraphs[match.newIndex]
        });
      } else {
        unchangedParagraphs.push({
          index: match.oldIndex,
          similarity: match.similarity,
          content: oldParagraphs[match.oldIndex]
        });
      }
    }
    
    const deletedParagraphs = [];
    for (let i = 0; i < oldCount; i++) {
      if (!oldUsed.has(i)) {
        deletedParagraphs.push({
          index: i,
          content: oldParagraphs[i]
        });
      }
    }
    
    const addedParagraphs = [];
    for (let j = 0; j < newCount; j++) {
      if (!newUsed.has(j)) {
        addedParagraphs.push({
          index: j,
          content: newParagraphs[j]
        });
      }
    }
    
    const matchedCount = matches.length;
    const maxCount = Math.max(oldCount, newCount);
    
    let movementScore = 1.0;
    
    if (maxCount > 0) {
      const coverageRatio = matchedCount / maxCount;
      
      let positionPenalty = 0;
      if (movedParagraphs.length > 0) {
        let maxPossibleMovement = 0;
        let actualMovement = 0;
        
        for (const moved of movedParagraphs) {
          const dist = Math.abs(moved.originalIndex - moved.newIndex);
          actualMovement += dist;
          
          const maxDist = Math.max(moved.originalIndex, maxCount - moved.originalIndex);
          maxPossibleMovement += Math.max(maxDist, 1);
        }
        
        if (maxPossibleMovement > 0) {
          positionPenalty = actualMovement / maxPossibleMovement;
        }
      }
      
      movementScore = coverageRatio * (1.0 - positionPenalty * 0.5);
    }
    
    const effectiveChangeRatio = (deletedParagraphs.length + addedParagraphs.length + movedParagraphs.length * 0.3) / Math.max(oldCount, newCount, 1);
    
    return {
      movementScore: Math.max(0.0, Math.min(1.0, movementScore)),
      movedParagraphs,
      unchangedParagraphs,
      deletedParagraphs,
      addedParagraphs,
      effectiveChangeRatio
    };
  }

  _normalizeParagraph(paragraph, opts) {
    let normalized = paragraph.trim();
    if (opts.ignoreCase) {
      normalized = normalized.toLowerCase();
    }
    if (opts.ignoreWhitespace) {
      normalized = normalized.replace(/\s+/g, ' ');
    }
    return normalized;
  }

  _paragraphSimilarity(oldPara, newPara) {
    if (oldPara === newPara) return 1.0;
    if (oldPara.length === 0 || newPara.length === 0) return 0.0;
    
    const dist = distance(oldPara, newPara);
    const maxLength = Math.max(oldPara.length, newPara.length);
    
    return 1.0 - (dist / maxLength);
  }

  _detectTrueMovement(matches) {
    const movedIndices = new Set();
    const unchangedIndices = new Set();
    
    if (matches.length <= 1) {
      matches.forEach(m => unchangedIndices.add(m.oldIndex));
      return { movedIndices, unchangedIndices };
    }
    
    const newIndices = matches.map(m => m.newIndex);
    
    const isStrictlyIncreasing = (arr) => {
      for (let i = 1; i < arr.length; i++) {
        if (arr[i] <= arr[i-1]) return false;
      }
      return true;
    };
    
    if (isStrictlyIncreasing(newIndices)) {
      matches.forEach(m => unchangedIndices.add(m.oldIndex));
      return { movedIndices, unchangedIndices };
    }
    
    const lcs = this._longestIncreasingSubsequence(newIndices);
    
    const keepIndices = new Set(lcs);
    
    for (let i = 0; i < matches.length; i++) {
      if (keepIndices.has(i)) {
        unchangedIndices.add(matches[i].oldIndex);
      } else {
        movedIndices.add(matches[i].oldIndex);
      }
    }
    
    return { movedIndices, unchangedIndices };
  }

  _longestIncreasingSubsequence(arr) {
    if (arr.length === 0) return [];
    
    const tails = [];
    const prevIndices = new Array(arr.length).fill(-1);
    const tailIndices = new Array(arr.length + 1).fill(-1);
    let size = 0;
    
    for (let i = 0; i < arr.length; i++) {
      let left = 0;
      let right = size;
      
      while (left < right) {
        const mid = Math.floor((left + right) / 2);
        if (tails[mid] < arr[i]) {
          left = mid + 1;
        } else {
          right = mid;
        }
      }
      
      if (left > 0) {
        prevIndices[i] = tailIndices[left - 1];
      }
      tails[left] = arr[i];
      tailIndices[left] = i;
      
      if (left === size) {
        size++;
      }
    }
    
    const result = [];
    let current = tailIndices[size - 1];
    while (current !== -1) {
      result.push(current);
      current = prevIndices[current];
    }
    
    return result.reverse();
  }

  scoreWithMarkdownBlocks(oldText, newText, options = {}) {
    const opts = { ...this.options, ...options };
    const startTime = Date.now();
    
    const oldBlocks = this._parseMarkdownBlocks(oldText);
    const newBlocks = this._parseMarkdownBlocks(newText);
    
    this._checkTimeout(startTime, opts);
    
    const blockAnalysis = this._compareMarkdownBlocks(oldBlocks, newBlocks, opts, startTime);
    
    this._checkTimeout(startTime, opts);
    
    const baseScore = this.score(oldText, newText, opts);
    
    const blockScore = blockAnalysis.overallSimilarity;
    
    const finalScore = baseScore.score * opts.textBaseWeight + blockScore * opts.markdownBlockWeight;
    
    return {
      ...baseScore,
      score: Math.min(1.0, Math.max(0.0, finalScore)),
      components: {
        ...baseScore.components,
        blockSimilarity: blockScore
      },
      markdownAnalysis: {
        oldBlocks: oldBlocks.length,
        newBlocks: newBlocks.length,
        blockDetails: blockAnalysis.details,
        overallBlockSimilarity: blockScore,
        effectiveChangeRatio: blockAnalysis.effectiveChangeRatio
      }
    };
  }

  _parseMarkdownBlocks(text) {
    const blocks = [];
    const lines = text.split('\n');
    let currentBlock = null;
    let inCodeBlock = false;
    let codeBlockLanguage = '';
    let inList = false;
    let listType = null;
    let inBlockquote = false;
    let tableStartLine = -1;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      
      if (trimmed.startsWith('```')) {
        if (!inCodeBlock) {
          if (currentBlock) {
            blocks.push(currentBlock);
          }
          inCodeBlock = true;
          codeBlockLanguage = trimmed.slice(3).trim();
          currentBlock = {
            type: 'code',
            language: codeBlockLanguage,
            content: '',
            startLine: i
          };
        } else {
          if (currentBlock) {
            currentBlock.endLine = i;
            blocks.push(currentBlock);
          }
          inCodeBlock = false;
          currentBlock = null;
        }
        continue;
      }
      
      if (inCodeBlock) {
        currentBlock.content += (currentBlock.content ? '\n' : '') + line;
        continue;
      }
      
      if (trimmed.length === 0) {
        if (currentBlock) {
          currentBlock.endLine = i - 1;
          blocks.push(currentBlock);
          currentBlock = null;
        }
        inList = false;
        inBlockquote = false;
        listType = null;
        continue;
      }
      
      const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
      if (headingMatch) {
        if (currentBlock) {
          currentBlock.endLine = i - 1;
          blocks.push(currentBlock);
        }
        currentBlock = {
          type: 'heading',
          level: headingMatch[1].length,
          content: headingMatch[2],
          startLine: i,
          endLine: i
        };
        blocks.push(currentBlock);
        currentBlock = null;
        inList = false;
        inBlockquote = false;
        continue;
      }
      
      if (trimmed.startsWith('>')) {
        if (!inBlockquote || !currentBlock || currentBlock.type !== 'blockquote') {
          if (currentBlock) {
            currentBlock.endLine = i - 1;
            blocks.push(currentBlock);
          }
          inBlockquote = true;
          currentBlock = {
            type: 'blockquote',
            content: trimmed.replace(/^>\s*/, ''),
            startLine: i
          };
        } else {
          currentBlock.content += '\n' + trimmed.replace(/^>\s*/, '');
        }
        inList = false;
        continue;
      }
      
      const tableSeparatorMatch = trimmed.match(/^[\|:-][\s\|:-]*$/);
      if (tableSeparatorMatch && tableStartLine >= 0) {
        continue;
      }
      
      if (trimmed.includes('|')) {
        const isTableRow = this._isTableRow(trimmed);
        const isSeparator = this._isTableSeparator(trimmed);
        
        if (isTableRow && !isSeparator) {
          if (lines[i + 1]) {
            const nextLine = lines[i + 1].trim();
            if (this._isTableSeparator(nextLine)) {
              if (currentBlock) {
                currentBlock.endLine = i - 1;
                blocks.push(currentBlock);
              }
              tableStartLine = i;
              currentBlock = {
                type: 'table',
                content: line,
                rows: [],
                headerRow: null,
                startLine: i
              };
              inList = false;
              inBlockquote = false;
              continue;
            }
          }
        }
      }
      
      if (tableStartLine >= 0 && currentBlock && currentBlock.type === 'table') {
        currentBlock.content += '\n' + line;
        
        if (this._isTableSeparator(trimmed)) {
          if (currentBlock.rows.length > 0) {
            currentBlock.headerRow = currentBlock.rows[currentBlock.rows.length - 1];
          }
        } else if (this._isTableRow(trimmed)) {
          const row = this._parseTableRow(trimmed);
          if (row) {
            currentBlock.rows.push(row);
          }
        }
        continue;
      }
      
      const unorderedListMatch = trimmed.match(/^[\*\+\-]\s+(.+)$/);
      const orderedListMatch = trimmed.match(/^(\d+)[\.\)]\s+(.+)$/);
      
      if (unorderedListMatch || orderedListMatch) {
        const newListType = unorderedListMatch ? 'unordered' : 'ordered';
        
        if (!inList || !currentBlock || currentBlock.type !== 'list' || currentBlock.listType !== newListType) {
          if (currentBlock) {
            currentBlock.endLine = i - 1;
            blocks.push(currentBlock);
          }
          inList = true;
          listType = newListType;
          currentBlock = {
            type: 'list',
            listType: newListType,
            items: [unorderedListMatch ? unorderedListMatch[1] : orderedListMatch[2]],
            startLine: i
          };
        } else {
          currentBlock.items.push(unorderedListMatch ? unorderedListMatch[1] : orderedListMatch[2]);
        }
        inBlockquote = false;
        tableStartLine = -1;
        continue;
      }
      
      const thematicBreakMatch = trimmed.match(/^([\*\-_])\s*\1\s*\1[\s\*\-_]*$/);
      if (thematicBreakMatch) {
        if (currentBlock) {
          currentBlock.endLine = i - 1;
          blocks.push(currentBlock);
        }
        blocks.push({
          type: 'thematicBreak',
          content: trimmed,
          startLine: i,
          endLine: i
        });
        currentBlock = null;
        inList = false;
        inBlockquote = false;
        tableStartLine = -1;
        continue;
      }
      
      if (!currentBlock || currentBlock.type !== 'paragraph') {
        if (currentBlock) {
          currentBlock.endLine = i - 1;
          blocks.push(currentBlock);
        }
        currentBlock = {
          type: 'paragraph',
          content: trimmed,
          startLine: i
        };
      } else {
        currentBlock.content += ' ' + trimmed;
      }
      inList = false;
      inBlockquote = false;
      tableStartLine = -1;
    }
    
    if (currentBlock) {
      currentBlock.endLine = lines.length - 1;
      blocks.push(currentBlock);
    }
    
    return blocks;
  }

  _isTableRow(line) {
    if (!line || !line.includes('|')) return false;
    
    const trimmed = line.trim();
    if (!trimmed.startsWith('|') && !trimmed.endsWith('|')) {
      if ((trimmed.match(/\|/g) || []).length < 2) {
        return false;
      }
    }
    
    return true;
  }

  _isTableSeparator(line) {
    if (!line) return false;
    
    const trimmed = line.trim();
    
    if (trimmed.match(/^[\|:\-][\s\|:\+\-]*$/)) {
      if (trimmed.match(/[\-=]/)) {
        return true;
      }
    }
    
    return false;
  }

  _parseTableRow(line) {
    if (!line) return null;
    
    let cells = [];
    const parts = line.split('|');
    
    for (let i = 0; i < parts.length; i++) {
      const cell = parts[i].trim();
      if (i === 0 && cell === '') continue;
      if (i === parts.length - 1 && cell === '') continue;
      cells.push(cell);
    }
    
    return cells.length > 0 ? cells : null;
  }

  _compareMarkdownBlocks(oldBlocks, newBlocks, opts, startTime) {
    const details = [];
    let matchedPairs = [];
    let totalSimilarity = 0;
    
    const oldUsed = new Set();
    const newUsed = new Set();
    
    for (let i = 0; i < oldBlocks.length; i++) {
      this._checkTimeout(startTime, opts);
      
      for (let j = 0; j < newBlocks.length; j++) {
        this._checkTimeout(startTime, opts);
        
        if (oldUsed.has(i) || newUsed.has(j)) continue;
        
        const oldBlock = oldBlocks[i];
        const newBlock = newBlocks[j];
        
        if (oldBlock.type !== newBlock.type) continue;
        
        const similarity = this._compareSingleBlock(oldBlock, newBlock, opts);
        
        if (similarity >= 0.5) {
          matchedPairs.push({
            oldIndex: i,
            newIndex: j,
            oldBlock,
            newBlock,
            similarity,
            status: 'modified'
          });
          oldUsed.add(i);
          newUsed.add(j);
          totalSimilarity += similarity;
        }
      }
    }
    
    const deletedParagraphs = [];
    for (let i = 0; i < oldBlocks.length; i++) {
      if (!oldUsed.has(i)) {
        details.push({
          type: 'deleted',
          oldIndex: i,
          oldBlock: oldBlocks[i],
          similarity: 0
        });
        deletedParagraphs.push(oldBlocks[i]);
      }
    }
    
    const addedParagraphs = [];
    for (let j = 0; j < newBlocks.length; j++) {
      if (!newUsed.has(j)) {
        details.push({
          type: 'added',
          newIndex: j,
          newBlock: newBlocks[j],
          similarity: 0
        });
        addedParagraphs.push(newBlocks[j]);
      }
    }
    
    for (const pair of matchedPairs) {
      if (pair.oldIndex === pair.newIndex && pair.similarity === 1.0) {
        pair.status = 'unchanged';
      }
      details.push({
        type: pair.status,
        oldIndex: pair.oldIndex,
        newIndex: pair.newIndex,
        oldBlock: pair.oldBlock,
        newBlock: pair.newBlock,
        similarity: pair.similarity
      });
    }
    
    const totalBlocks = Math.max(oldBlocks.length, newBlocks.length);
    const matchedCount = matchedPairs.length;
    const unchangedCount = matchedPairs.filter(p => p.status === 'unchanged').length;
    
    let overallSimilarity = 0;
    if (totalBlocks > 0) {
      const coverageRatio = (matchedCount + unchangedCount * 0.5) / totalBlocks;
      const avgSimilarity = matchedCount > 0 ? totalSimilarity / matchedCount : 0;
      overallSimilarity = coverageRatio * 0.5 + avgSimilarity * 0.5;
    }
    
    const modifiedCount = matchedCount - unchangedCount;
    const effectiveChangeRatio = (deletedParagraphs.length + addedParagraphs.length + modifiedCount * 0.5) / Math.max(oldBlocks.length, newBlocks.length, 1);
    
    return {
      overallSimilarity,
      details,
      effectiveChangeRatio
    };
  }

  _compareSingleBlock(oldBlock, newBlock, opts) {
    if (oldBlock.type !== newBlock.type) return 0;
    
    switch (oldBlock.type) {
      case 'heading':
        return this._compareHeadingBlock(oldBlock, newBlock, opts);
        
      case 'code':
        return this._compareCodeBlock(oldBlock, newBlock, opts);
        
      case 'list':
        return this._compareListBlock(oldBlock, newBlock, opts);
        
      case 'table':
        return this._compareTableBlock(oldBlock, newBlock, opts);
        
      case 'blockquote':
      case 'paragraph':
        return this._compareTextContent(oldBlock.content, newBlock.content, opts);
        
      case 'thematicBreak':
        return 1.0;
        
      default:
        return this._compareTextContent(
          oldBlock.content || '', 
          newBlock.content || '', 
          opts
        );
    }
  }

  _compareHeadingBlock(oldBlock, newBlock, opts) {
    const levelSame = oldBlock.level === newBlock.level;
    const contentSimilarity = this._compareTextContent(oldBlock.content, newBlock.content, opts);
    
    if (levelSame) {
      return contentSimilarity;
    } else {
      return contentSimilarity * opts.headingLevelPenalty;
    }
  }

  _compareCodeBlock(oldBlock, newBlock, opts) {
    const languageSame = oldBlock.language === newBlock.language;
    const contentSimilarity = this._compareTextContent(oldBlock.content, newBlock.content, opts);
    
    if (languageSame) {
      return contentSimilarity;
    } else {
      return contentSimilarity * opts.codeLanguagePenalty;
    }
  }

  _compareListBlock(oldBlock, newBlock, opts) {
    const listTypeSame = oldBlock.listType === newBlock.listType;
    
    const oldItems = oldBlock.items || [];
    const newItems = newBlock.items || [];
    
    if (oldItems.length === 0 && newItems.length === 0) {
      return listTypeSame ? 1.0 : opts.listTypePenalty;
    }
    
    let itemSimilarity = 0;
    const maxItems = Math.max(oldItems.length, newItems.length);
    
    let matchedItemScore = 0;
    const usedNew = new Set();
    
    for (let i = 0; i < oldItems.length; i++) {
      let bestSimilarity = 0;
      let bestJ = -1;
      
      for (let j = 0; j < newItems.length; j++) {
        if (usedNew.has(j)) continue;
        
        const similarity = this._compareTextContent(oldItems[i], newItems[j], opts);
        if (similarity > bestSimilarity) {
          bestSimilarity = similarity;
          bestJ = j;
        }
      }
      
      if (bestJ >= 0) {
        matchedItemScore += bestSimilarity;
        usedNew.add(bestJ);
      }
    }
    
    if (maxItems > 0) {
      itemSimilarity = matchedItemScore / maxItems;
    }
    
    if (listTypeSame) {
      return itemSimilarity;
    } else {
      return itemSimilarity * opts.listTypePenalty;
    }
  }

  _compareTableBlock(oldBlock, newBlock, opts) {
    const oldRows = oldBlock.rows || [];
    const newRows = newBlock.rows || [];
    
    if (oldRows.length === 0 && newRows.length === 0) {
      return this._compareTextContent(oldBlock.content || '', newBlock.content || '', opts);
    }
    
    const maxRows = Math.max(oldRows.length, newRows.length);
    if (maxRows === 0) return 1.0;
    
    let totalCellSimilarity = 0;
    const usedNewRows = new Set();
    
    for (let i = 0; i < oldRows.length; i++) {
      let bestRowSimilarity = -1;
      let bestJ = -1;
      
      for (let j = 0; j < newRows.length; j++) {
        if (usedNewRows.has(j)) continue;
        
        const { similarity } = this._compareTableRow(oldRows[i], newRows[j], opts);
        if (similarity > bestRowSimilarity) {
          bestRowSimilarity = similarity;
          bestJ = j;
        }
      }
      
      if (bestJ >= 0) {
        totalCellSimilarity += bestRowSimilarity;
        usedNewRows.add(bestJ);
      }
    }
    
    const rowCountDiff = Math.abs(oldRows.length - newRows.length);
    
    let rowSimilarity = 1.0;
    
    if (maxRows > 0) {
      const matchedRows = oldRows.length - rowCountDiff;
      rowSimilarity = (matchedRows > 0 ? totalCellSimilarity / matchedRows : 0) * 0.8 + 
                      (1.0 - rowCountDiff / maxRows) * 0.2;
    }
    
    return Math.max(0.0, Math.min(1.0, rowSimilarity));
  }

  _compareTableRow(oldRow, newRow, opts) {
    if (!oldRow || !newRow) {
      return { similarity: 0, cellCount: 0 };
    }
    
    const maxCells = Math.max(oldRow.length, newRow.length);
    if (maxCells === 0) {
      return { similarity: 1.0, cellCount: 0 };
    }
    
    let totalSimilarity = 0;
    const minCells = Math.min(oldRow.length, newRow.length);
    
    for (let i = 0; i < minCells; i++) {
      totalSimilarity += this._compareTextContent(oldRow[i], newRow[i], opts);
    }
    
    const extraCells = maxCells - minCells;
    const penalty = extraCells * 0.1;
    
    const similarity = Math.max(0, (totalSimilarity / maxCells) - penalty);
    
    return { similarity, cellCount: maxCells };
  }

  _compareTextContent(oldContent, newContent, opts) {
    if (oldContent === newContent) return 1.0;
    if (!oldContent || !newContent) return 0.0;
    
    let oldText = oldContent;
    let newText = newContent;
    
    if (opts.ignoreWhitespace) {
      oldText = oldText.replace(/\s+/g, ' ').trim();
      newText = newText.replace(/\s+/g, ' ').trim();
    }
    
    if (opts.ignoreCase) {
      oldText = oldText.toLowerCase();
      newText = newText.toLowerCase();
    }
    
    if (oldText === newText) return 1.0;
    
    const maxLength = Math.max(oldText.length, newText.length);
    if (maxLength <= opts.maxLevenshteinLength) {
      return this._levenshteinScore(oldText, newText);
    } else {
      return this._chunkedEditScore(oldText, newText, opts);
    }
  }
}

export default SimilarityScorer;
