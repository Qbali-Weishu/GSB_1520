import { distance } from 'fastest-levenshtein';

export class SimilarityScorer {
  constructor() {
    this.options = {
      ignoreWhitespace: true,
      ignoreCase: false,
      weightEdit: 0.3,
      weightJaccard: 0.3,
      weightCosine: 0.2,
      weightLength: 0.2
    };
  }

  score(oldText, newText, options = {}) {
    const opts = { ...this.options, ...options };
    
    if (!oldText && !newText) {
      return {
        score: 1.0,
        components: {
          editSimilarity: 1.0,
          jaccardSimilarity: 1.0,
          cosineSimilarity: 1.0,
          lengthStability: 1.0
        },
        details: {
          oldLength: 0,
          newLength: 0,
          oldWords: 0,
          newWords: 0
        }
      };
    }
    if (!oldText || !newText) {
      return {
        score: 0.0,
        components: {
          editSimilarity: 0.0,
          jaccardSimilarity: 0.0,
          cosineSimilarity: 0.0,
          lengthStability: 0.0
        },
        details: {
          oldLength: oldText ? oldText.length : 0,
          newLength: newText ? newText.length : 0,
          oldWords: oldText ? this._tokenize(oldText).length : 0,
          newWords: newText ? this._tokenize(newText).length : 0
        }
      };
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
    
    const editScore = this._levenshteinScore(processedOld, processedNew);
    const jaccardScore = this._jaccardScore(processedOld, processedNew);
    const cosineScore = this._cosineSimilarity(processedOld, processedNew);
    const lengthScore = this._lengthStabilityScore(processedOld, processedNew);
    
    const finalScore = 
      editScore * opts.weightEdit +
      jaccardScore * opts.weightJaccard +
      cosineScore * opts.weightCosine +
      lengthScore * opts.weightLength;
    
    return {
      score: Math.min(1.0, Math.max(0.0, finalScore)),
      components: {
        editSimilarity: editScore,
        jaccardSimilarity: jaccardScore,
        cosineSimilarity: cosineScore,
        lengthStability: lengthScore
      },
      details: {
        oldLength: oldText.length,
        newLength: newText.length,
        oldWords: this._tokenize(processedOld).length,
        newWords: this._tokenize(processedNew).length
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

  _tokenize(text) {
    return text
      .toLowerCase()
      .split(/[\s,.\?!;:'"()\[\]{}<>\/\\@#$%^&*_+=|`~\-]+/)
      .filter(token => token.length > 0);
  }

  _getTermFrequency(tokens) {
    const freq = {};
    for (const token of tokens) {
      freq[token] = (freq[token] || 0) + 1;
    }
    return freq;
  }

  scoreWithMovement(oldText, newText) {
    const oldParagraphs = this._splitParagraphs(oldText);
    const newParagraphs = this._splitParagraphs(newText);
    
    const baseScore = this.score(oldText, newText);
    
    const movementScore = this._calculateMovementScore(oldParagraphs, newParagraphs);
    
    return {
      ...baseScore,
      components: {
        ...baseScore.components,
        movementSimilarity: movementScore
      },
      paragraphAnalysis: {
        oldParagraphs: oldParagraphs.length,
        newParagraphs: newParagraphs.length,
        movedParagraphs: this._findMovedParagraphs(oldParagraphs, newParagraphs)
      }
    };
  }

  _splitParagraphs(text) {
    return text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
  }

  _calculateMovementScore(oldParagraphs, newParagraphs) {
    if (oldParagraphs.length === 0 && newParagraphs.length === 0) return 1.0;
    if (oldParagraphs.length === 0 || newParagraphs.length === 0) return 0.0;
    
    const normalizedOld = oldParagraphs.map(p => p.trim().toLowerCase());
    const normalizedNew = newParagraphs.map(p => p.trim().toLowerCase());
    
    const matchedIndices = [];
    const usedOld = new Set();
    
    for (let i = 0; i < normalizedNew.length; i++) {
      const newPara = normalizedNew[i];
      
      for (let j = 0; j < normalizedOld.length; j++) {
        if (usedOld.has(j)) continue;
        
        const similarity = this._levenshteinScore(normalizedOld[j], newPara);
        if (similarity > 0.9) {
          matchedIndices.push({ oldIndex: j, newIndex: i });
          usedOld.add(j);
          break;
        }
      }
    }
    
    let positionScore = 0;
    if (matchedIndices.length > 0) {
      let positionChanges = 0;
      for (const match of matchedIndices) {
        positionChanges += Math.abs(match.oldIndex - match.newIndex);
      }
      
      const maxPossibleChange = matchedIndices.length * Math.max(oldParagraphs.length, newParagraphs.length);
      if (maxPossibleChange > 0) {
        positionScore = 1.0 - (positionChanges / maxPossibleChange);
      } else {
        positionScore = 1.0;
      }
    }
    
    const coverageScore = matchedIndices.length / Math.max(oldParagraphs.length, newParagraphs.length);
    
    return (positionScore + coverageScore) / 2;
  }

  _findMovedParagraphs(oldParagraphs, newParagraphs) {
    const moved = [];
    const usedOld = new Set();
    
    for (let i = 0; i < newParagraphs.length; i++) {
      const newPara = newParagraphs[i].trim().toLowerCase();
      
      for (let j = 0; j < oldParagraphs.length; j++) {
        if (usedOld.has(j)) continue;
        
        const oldPara = oldParagraphs[j].trim().toLowerCase();
        const similarity = this._levenshteinScore(oldPara, newPara);
        
        if (similarity > 0.9 && i !== j) {
          moved.push({
            originalIndex: j,
            newIndex: i,
            similarity: similarity,
            content: newParagraphs[i]
          });
          usedOld.add(j);
          break;
        }
      }
    }
    
    return moved;
  }
}

export default SimilarityScorer;
