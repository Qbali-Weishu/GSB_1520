import { distance } from 'fastest-levenshtein';

export class SimilarityScorer {
  constructor(options = {}) {
    this.options = {
      ignoreWhitespace: true,
      ignoreCase: true,
      weightEdit: 0.15,
      weightJaccard: 0.25,
      weightCosine: 0.25,
      weightLength: 0.10,
      weightContentMatch: 0.25,
      timeout: 5000,
      maxTextLength: 100000,
      chunkSize: 5000,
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
    
    if (this._checkTimeout(startTime, opts.timeout)) {
      return this._buildScoreResult(0.5, 0.5, 0.5, 0.5, 0.5, 
        oldText.length, newText.length, 0, 0);
    }
    
    const editScore = this._levenshteinScore(processedOld, processedNew);
    const jaccardScore = this._jaccardScore(processedOld, processedNew);
    const cosineScore = this._cosineSimilarity(processedOld, processedNew);
    const lengthScore = this._lengthStabilityScore(processedOld, processedNew);
    const contentMatchScore = this._contentMatchScore(processedOld, processedNew);
    
    const finalScore = 
      editScore * opts.weightEdit +
      jaccardScore * opts.weightJaccard +
      cosineScore * opts.weightCosine +
      lengthScore * opts.weightLength +
      contentMatchScore * opts.weightContentMatch;
    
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
      newTokens.length,
      contentMatchScore
    );
  }

  _buildScoreResult(score, editSimilarity, jaccardSimilarity, cosineSimilarity, 
                    lengthStability, oldLength, newLength, oldWords, newWords, 
                    contentMatchScore = null) {
    const result = {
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
    
    if (contentMatchScore !== null) {
      result.components.contentMatchSimilarity = contentMatchScore;
    }
    
    return result;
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
    
    const intersection = new Set([...oldTokens].filter(x => newTokens.has(x)));
    const union = new Set([...oldTokens, ...newTokens]);
    
    return intersection.size / union.size;
  }

  _cosineSimilarity(oldText, newText) {
    const oldTokens = this._tokenize(oldText);
    const newTokens = this._tokenize(newText);
    
    if (oldTokens.length === 0 && newTokens.length === 0) return 1.0;
    if (oldTokens.length === 0 || newTokens.length === 0) return 0.0;
    
    const oldFreq = this._getTermFrequency(oldTokens);
    const newFreq = this._getTermFrequency(newTokens);
    
    const allTerms = new Set([...Object.keys(oldFreq), ...Object.keys(newFreq)]);
    
    let dotProduct = 0;
    let oldMagnitude = 0;
    let newMagnitude = 0;
    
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

  _contentMatchScore(oldText, newText) {
    const oldTokens = this._tokenize(oldText);
    const newTokens = this._tokenize(newText);
    
    if (oldTokens.length === 0 && newTokens.length === 0) return 1.0;
    if (oldTokens.length === 0 || newTokens.length === 0) return 0.0;
    
    const oldFreq = this._getTermFrequency(oldTokens);
    const newFreq = this._getTermFrequency(newTokens);
    
    const allTerms = new Set([...Object.keys(oldFreq), ...Object.keys(newFreq)]);
    
    let matchedCount = 0;
    let totalCount = 0;
    
    for (const term of allTerms) {
      const oldVal = oldFreq[term] || 0;
      const newVal = newFreq[term] || 0;
      
      matchedCount += Math.min(oldVal, newVal);
      totalCount += Math.max(oldVal, newVal);
    }
    
    return totalCount > 0 ? matchedCount / totalCount : 1.0;
  }

  _getTermFrequency(tokens) {
    const freq = {};
    for (const token of tokens) {
      freq[token] = (freq[token] || 0) + 1;
    }
    return freq;
  }

  _checkTimeout(startTime, timeout) {
    return Date.now() - startTime > timeout;
  }

  scoreWithMovement(oldText, newText, options = {}) {
    const opts = { ...this.options, ...options };
    const oldParagraphs = this._splitParagraphs(oldText);
    const newParagraphs = this._splitParagraphs(newText);
    
    const baseScore = this.score(oldText, newText, opts);
    
    const movementAnalysis = this._analyzeParagraphMovement(oldParagraphs, newParagraphs, opts);
    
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
        unchangedParagraphs: movementAnalysis.unchangedParagraphs
      }
    };
  }

  _splitParagraphs(text) {
    return text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
  }

  _analyzeParagraphMovement(oldParagraphs, newParagraphs, opts) {
    const oldCount = oldParagraphs.length;
    const newCount = newParagraphs.length;
    
    const oldNormalized = oldParagraphs.map(p => this._normalizeParagraph(p, opts));
    const newNormalized = newParagraphs.map(p => this._normalizeParagraph(p, opts));
    
    const oldUsed = new Set();
    const newUsed = new Set();
    const matches = [];
    
    for (let i = 0; i < oldCount; i++) {
      for (let j = 0; j < newCount; j++) {
        if (oldUsed.has(i) || newUsed.has(j)) continue;
        
        const similarity = this._paragraphSimilarity(oldNormalized[i], newNormalized[j]);
        if (similarity >= 0.9) {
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
        const totalPossibleMovement = matchedCount * maxCount;
        let actualMovement = 0;
        for (const moved of movedParagraphs) {
          actualMovement += Math.abs(moved.originalIndex - moved.newIndex);
        }
        positionPenalty = totalPossibleMovement > 0 ? actualMovement / totalPossibleMovement : 0;
      }
      
      movementScore = coverageRatio * (1.0 - positionPenalty * 0.3);
    }
    
    if (deletedParagraphs.length > 0 || addedParagraphs.length > 0) {
      const changeRatio = (deletedParagraphs.length + addedParagraphs.length) / maxCount;
      movementScore *= (1.0 - changeRatio * 0.2);
    }
    
    return {
      movementScore: Math.max(0.0, Math.min(1.0, movementScore)),
      movedParagraphs,
      unchangedParagraphs,
      deletedParagraphs,
      addedParagraphs
    };
  }

  _detectTrueMovement(matches) {
    const movedIndices = new Set();
    const unchangedIndices = new Set();
    
    if (matches.length <= 1) {
      matches.forEach(m => unchangedIndices.add(m.oldIndex));
      return { movedIndices, unchangedIndices };
    }
    
    const newIndices = matches.map(m => m.newIndex);
    const oldIndices = matches.map(m => m.oldIndex);
    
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

  scoreWithMarkdownBlocks(oldText, newText, options = {}) {
    const opts = { ...this.options, ...options };
    
    const oldBlocks = this._parseMarkdownBlocks(oldText);
    const newBlocks = this._parseMarkdownBlocks(newText);
    
    const blockAnalysis = this._compareMarkdownBlocks(oldBlocks, newBlocks, opts);
    
    const baseScore = this.score(oldText, newText, opts);
    
    const blockScore = blockAnalysis.overallSimilarity;
    
    const finalScore = baseScore.score * 0.4 + blockScore * 0.6;
    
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
        overallBlockSimilarity: blockScore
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
      
      if (trimmed.includes('|') && trimmed.startsWith('|') && lines[i + 1]) {
        const nextLine = lines[i + 1].trim();
        if (nextLine.match(/^[\|:-][\s\|: -]*$/)) {
          if (currentBlock) {
            currentBlock.endLine = i - 1;
            blocks.push(currentBlock);
          }
          tableStartLine = i;
          currentBlock = {
            type: 'table',
            content: line,
            startLine: i
          };
          inList = false;
          inBlockquote = false;
          continue;
        }
      }
      
      if (tableStartLine >= 0 && currentBlock && currentBlock.type === 'table') {
        currentBlock.content += '\n' + line;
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

  _compareMarkdownBlocks(oldBlocks, newBlocks, opts) {
    const details = [];
    let matchedPairs = [];
    let totalSimilarity = 0;
    
    const oldUsed = new Set();
    const newUsed = new Set();
    
    for (let i = 0; i < oldBlocks.length; i++) {
      for (let j = 0; j < newBlocks.length; j++) {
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
    
    for (let i = 0; i < oldBlocks.length; i++) {
      if (!oldUsed.has(i)) {
        details.push({
          type: 'deleted',
          oldIndex: i,
          oldBlock: oldBlocks[i],
          similarity: 0
        });
      }
    }
    
    for (let j = 0; j < newBlocks.length; j++) {
      if (!newUsed.has(j)) {
        details.push({
          type: 'added',
          newIndex: j,
          newBlock: newBlocks[j],
          similarity: 0
        });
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
    
    return {
      overallSimilarity,
      details
    };
  }

  _compareSingleBlock(oldBlock, newBlock, opts) {
    if (oldBlock.type !== newBlock.type) return 0;
    
    let oldContent = '';
    let newContent = '';
    
    switch (oldBlock.type) {
      case 'heading':
        if (oldBlock.level !== newBlock.level) return 0.3;
        oldContent = oldBlock.content;
        newContent = newBlock.content;
        break;
        
      case 'code':
        if (oldBlock.language !== newBlock.language) return 0.2;
        oldContent = oldBlock.content;
        newContent = newBlock.content;
        break;
        
      case 'list':
        if (oldBlock.listType !== newBlock.listType) return 0.3;
        oldContent = oldBlock.items.join('\n');
        newContent = newBlock.items.join('\n');
        break;
        
      case 'table':
      case 'blockquote':
      case 'paragraph':
        oldContent = oldBlock.content;
        newContent = newBlock.content;
        break;
        
      case 'thematicBreak':
        return 1.0;
        
      default:
        oldContent = oldBlock.content || '';
        newContent = newBlock.content || '';
    }
    
    if (opts.ignoreCase) {
      oldContent = oldContent.toLowerCase();
      newContent = newContent.toLowerCase();
    }
    
    if (oldContent === newContent) return 1.0;
    
    return this._levenshteinScore(oldContent, newContent);
  }
}

export default SimilarityScorer;
