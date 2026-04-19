export const testCases = [
  {
    id: 'identical',
    name: '完全一致的文本',
    description: '两段文本完全相同，相似度应为 1.0',
    oldText: `Hello, world!
This is a test text.
It has multiple lines.`,
    newText: `Hello, world!
This is a test text.
It has multiple lines.`,
    expected: {
      similarity: 1.0,
      addedCount: 0,
      removedCount: 0,
      changeRatio: 0
    }
  },
  {
    id: 'minor_change',
    name: '小幅修改',
    description: '单个单词修改，相似度应很高',
    oldText: 'The quick brown fox jumps over the lazy dog.',
    newText: 'The quick brown fox walks over the lazy dog.',
    expected: {
      minSimilarity: 0.8,
      addedCount: 1,
      removedCount: 1
    }
  },
  {
    id: 'major_change',
    name: '大幅修改',
    description: '大部分内容被修改，相似度应较低',
    oldText: `The quick brown fox jumps over the lazy dog.
This is a classic sentence used for testing.
It contains every letter of the alphabet.`,
    newText: `A journey of a thousand miles begins with a single step.
This is a famous Chinese proverb.
It teaches us about persistence and patience.`,
    expected: {
      maxSimilarity: 0.5
    }
  },
  {
    id: 'paragraph_reorder',
    name: '段落调换',
    description: '段落顺序调换，内容完全相同但顺序不同',
    oldText: `First paragraph: This is the introduction.
It sets the stage for what follows.

Second paragraph: This is the main content.
It contains the most important information.

Third paragraph: This is the conclusion.
It wraps everything up nicely.`,
    newText: `Third paragraph: This is the conclusion.
It wraps everything up nicely.

First paragraph: This is the introduction.
It sets the stage for what follows.

Second paragraph: This is the main content.
It contains the most important information.`,
    expected: {
      minSimilarity: 0.6,
      hasMovedParagraphs: true
    }
  },
  {
    id: 'new_content',
    name: '新增内容',
    description: '在原有文本基础上新增段落',
    oldText: `Original paragraph one.
This is the existing content.`,
    newText: `Original paragraph one.
This is the existing content.

New paragraph added here.
This is additional content.`,
    expected: {
      minSimilarity: 0.4,
      removedCount: 0
    }
  },
  {
    id: 'deleted_content',
    name: '删除内容',
    description: '删除部分原有内容',
    oldText: `First paragraph to keep.

Second paragraph to delete.
This entire section will be removed.

Third paragraph to keep.`,
    newText: `First paragraph to keep.

Third paragraph to keep.`,
    expected: {
      minSimilarity: 0.4,
      addedCount: 0
    }
  },
  {
    id: 'markdown',
    name: 'Markdown 格式',
    description: '包含 Markdown 格式的文本对比',
    oldText: `# Document Title

## Introduction

This is a **bold** text and this is *italic*.

- List item 1
- List item 2
- List item 3

\`\`\`javascript
const hello = 'world';
console.log(hello);
\`\`\``,
    newText: `# Updated Document Title

## Introduction

This is a **very bold** text and this is *also italic*.

- List item 1 (modified)
- New list item
- List item 3

\`\`\`javascript
const hello = 'universe';
console.log(hello);
\`\`\``,
    expected: {
      minSimilarity: 0.6
    }
  },
  {
    id: 'length_difference',
    name: '长度差异大',
    description: '测试相似度算法对长度差异的稳定性',
    oldText: 'Short text.',
    newText: `This is a much longer text.
It has multiple sentences.
The length difference is significant.
But we want the similarity score to be stable.`,
    expected: {
      maxSimilarity: 0.3
    }
  },
  {
    id: 'empty_text',
    name: '空文本',
    description: '其中一段文本为空字符串',
    oldText: '',
    newText: 'This is some content.',
    expected: {
      similarity: 0.0
    }
  },
  {
    id: 'whitespace_change',
    name: '空白字符变化',
    description: '仅空白字符不同的文本',
    oldText: 'hello   world  test',
    newText: 'hello world test',
    expected: {
      minSimilarity: 0.9
    }
  },
  {
    id: 'case_change',
    name: '大小写变化',
    description: '仅大小写不同的文本',
    oldText: 'HELLO WORLD TEST',
    newText: 'hello world test',
    expected: {
      minSimilarity: 0.5
    }
  },
  {
    id: 'single_word',
    name: '单个单词修改',
    description: '测试词级差异对比',
    oldText: 'The cat sat on the mat.',
    newText: 'The dog sat on the log.',
    expected: {
      minSimilarity: 0.5,
      addedCount: 2,
      removedCount: 2
    }
  },
  {
    id: 'chinese_text',
    name: '中文文本',
    description: '测试中文文本的差异对比',
    oldText: `今天天气真好。
我们去公园散步吧。
那里有很多美丽的花朵。`,
    newText: `今天天气不错。
我们去公园散步吧。
那里有很多漂亮的花朵。`,
    expected: {
      minSimilarity: 0.4
    }
  },
  {
    id: 'mixed_language',
    name: '混合语言',
    description: '中英文混合文本',
    oldText: `Hello 世界!
This is a 测试.
包含 mixed 内容.`,
    newText: `Hello 世界!
This is a test.
包含 mixed 内容 and more.`,
    expected: {
      minSimilarity: 0.6
    }
  },
  {
    id: 'complex_markdown',
    name: '复杂 Markdown',
    description: '包含表格、链接、图片的 Markdown',
    oldText: `# Complex Document

## Table Example

| Name | Age | City |
|------|-----|------|
| John | 30  | NYC  |
| Jane | 25  | LA   |

## Links and Images

[Visit Google](https://google.com)

![Alt text](https://example.com/image.png)

> This is a blockquote`,
    newText: `# Updated Complex Document

## Table Example

| Name  | Age | City     |
|-------|-----|----------|
| John  | 31  | New York |
| Jane  | 26  | LA       |
| Alice | 28  | Chicago  |

## Links and Images

[Visit Bing](https://bing.com)

![New image](https://example.com/new.png)

> This is an updated blockquote
> With additional content`,
    expected: {
      minSimilarity: 0.5
    }
  }
];

export const batchTestCases = testCases.map(tc => ({
  oldText: tc.oldText,
  newText: tc.newText
}));

export default {
  testCases,
  batchTestCases
};
