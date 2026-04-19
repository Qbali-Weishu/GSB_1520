import { diffLines, diffWords, diffChars, createTwoFilesPatch } from 'diff';

export class DiffEngine {
  constructor() {}

  compareLines(oldText, newText) {
    const differences = diffLines(oldText, newText);
    return this._formatLineDifferences(differences);
  }

  compareWords(oldText, newText) {
    const differences = diffWords(oldText, newText);
    return this._formatWordDifferences(differences);
  }

  compareChars(oldText, newText) {
    const differences = diffChars(oldText, newText);
    return this._formatCharDifferences(differences);
  }

  generateUnifiedDiff(oldText, newText, oldName = 'original', newName = 'modified') {
    return createTwoFilesPatch(oldName, newName, oldText, newText);
  }

  generateHtmlDiff(oldText, newText, level = 'word') {
    let differences;
    switch (level) {
      case 'line':
        differences = diffLines(oldText, newText);
        return this._lineDiffToHtml(differences);
      case 'word':
        differences = diffWords(oldText, newText);
        return this._wordDiffToHtml(differences);
      case 'char':
        differences = diffChars(oldText, newText);
        return this._charDiffToHtml(differences);
      default:
        differences = diffWords(oldText, newText);
        return this._wordDiffToHtml(differences);
    }
  }

  _formatLineDifferences(differences) {
    const result = {
      added: [],
      removed: [],
      unchanged: [],
      changes: []
    };

    let lineNumberOld = 1;
    let lineNumberNew = 1;

    differences.forEach((part, index) => {
      const lines = part.value.split('\n');
      if (lines[lines.length - 1] === '') {
        lines.pop();
      }

      if (part.added) {
        lines.forEach((line) => {
          result.added.push({ lineNumber: lineNumberNew++, content: line });
          result.changes.push({
            type: 'added',
            oldLine: null,
            newLine: lineNumberNew - 1,
            content: line
          });
        });
      } else if (part.removed) {
        lines.forEach((line) => {
          result.removed.push({ lineNumber: lineNumberOld++, content: line });
          result.changes.push({
            type: 'removed',
            oldLine: lineNumberOld - 1,
            newLine: null,
            content: line
          });
        });
      } else {
        lines.forEach((line) => {
          result.unchanged.push({ oldLine: lineNumberOld++, newLine: lineNumberNew++, content: line });
          result.changes.push({
            type: 'unchanged',
            oldLine: lineNumberOld - 1,
            newLine: lineNumberNew - 1,
            content: line
          });
        });
      }
    });

    return result;
  }

  _formatWordDifferences(differences) {
    const result = {
      added: [],
      removed: [],
      unchanged: [],
      changes: []
    };

    differences.forEach((part, index) => {
      const words = part.value.split(/(\s+)/).filter(w => w);
      
      words.forEach((word) => {
        if (part.added) {
          result.added.push({ content: word });
          result.changes.push({ type: 'added', content: word });
        } else if (part.removed) {
          result.removed.push({ content: word });
          result.changes.push({ type: 'removed', content: word });
        } else {
          result.unchanged.push({ content: word });
          result.changes.push({ type: 'unchanged', content: word });
        }
      });
    });

    return result;
  }

  _formatCharDifferences(differences) {
    const result = {
      added: [],
      removed: [],
      unchanged: [],
      changes: []
    };

    differences.forEach((part) => {
      const chars = part.value.split('');
      
      chars.forEach((char) => {
        if (part.added) {
          result.added.push({ content: char });
          result.changes.push({ type: 'added', content: char });
        } else if (part.removed) {
          result.removed.push({ content: char });
          result.changes.push({ type: 'removed', content: char });
        } else {
          result.unchanged.push({ content: char });
          result.changes.push({ type: 'unchanged', content: char });
        }
      });
    });

    return result;
  }

  _lineDiffToHtml(differences) {
    let html = '<div class="diff-container">';
    
    differences.forEach((part) => {
      const lines = part.value.split('\n');
      if (lines[lines.length - 1] === '') {
        lines.pop();
      }

      if (part.added) {
        lines.forEach((line) => {
          html += `<div class="diff-line added"><span class="line-marker">+</span><span class="line-content">${this._escapeHtml(line)}</span></div>`;
        });
      } else if (part.removed) {
        lines.forEach((line) => {
          html += `<div class="diff-line removed"><span class="line-marker">-</span><span class="line-content">${this._escapeHtml(line)}</span></div>`;
        });
      } else {
        lines.forEach((line) => {
          html += `<div class="diff-line unchanged"><span class="line-marker"> </span><span class="line-content">${this._escapeHtml(line)}</span></div>`;
        });
      }
    });

    html += '</div>';
    return html;
  }

  _wordDiffToHtml(differences) {
    let html = '<div class="diff-container">';
    html += '<div class="diff-content">';

    differences.forEach((part) => {
      const content = this._escapeHtml(part.value);
      if (part.added) {
        html += `<span class="diff-word added">${content}</span>`;
      } else if (part.removed) {
        html += `<span class="diff-word removed">${content}</span>`;
      } else {
        html += `<span class="diff-word unchanged">${content}</span>`;
      }
    });

    html += '</div></div>';
    return html;
  }

  _charDiffToHtml(differences) {
    let html = '<div class="diff-container">';
    html += '<div class="diff-content">';

    differences.forEach((part) => {
      const content = this._escapeHtml(part.value);
      if (part.added) {
        html += `<span class="diff-char added">${content}</span>`;
      } else if (part.removed) {
        html += `<span class="diff-char removed">${content}</span>`;
      } else {
        html += `<span class="diff-char unchanged">${content}</span>`;
      }
    });

    html += '</div></div>';
    return html;
  }

  _escapeHtml(text) {
    if (text === null || text === undefined) {
      return '';
    }
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}

export default DiffEngine;
