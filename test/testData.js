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
  },
  
  {
    id: 'false_positive_move_detection',
    name: '误报测试：删除中间段落',
    description: '删除中间段落时，其他段落位置变化不应被误判为移动',
    oldText: `第一段：保持不变。
这是第一段的内容。

第二段：将要删除。
这是第二段的内容。

第三段：保持不变但位置前移。
这是第三段的内容。`,
    newText: `第一段：保持不变。
这是第一段的内容。

第三段：保持不变但位置前移。
这是第三段的内容。`,
    expected: {
      minSimilarity: 0.4,
      shouldNotHaveMovedParagraphs: true,
      shouldHaveDeletedParagraphs: true
    }
  },
  
  {
    id: 'false_positive_move_insert',
    name: '误报测试：插入新段落',
    description: '插入新段落时，原有段落位置变化不应被误判为移动',
    oldText: `第一段：保持不变。
这是第一段的内容。

第三段：保持不变但位置后移。
这是第三段的内容。`,
    newText: `第一段：保持不变。
这是第一段的内容。

第二段：新插入的内容。
这是新插入的段落。

第三段：保持不变但位置后移。
这是第三段的内容。`,
    expected: {
      minSimilarity: 0.4,
      shouldNotHaveMovedParagraphs: true,
      shouldHaveAddedParagraphs: true
    }
  },
  
  {
    id: 'case_change_should_be_similar',
    name: '大小写变化应视为相似',
    description: '仅大小写不同的文本应有高相似度（ignoreCase默认开启）',
    oldText: 'HELLO WORLD THIS IS A TEST',
    newText: 'hello world this is a test',
    expected: {
      minSimilarity: 0.95,
      similarity: 1.0
    }
  },
  
  {
    id: 'paragraph_reorder_high_similarity',
    name: '段落调换应有高相似度',
    description: '内容完全相同仅顺序调换，相似度应该很高',
    oldText: `第一部分：介绍
这是介绍内容。

第二部分：主体
这是主体内容。

第三部分：总结
这是总结内容。`,
    newText: `第三部分：总结
这是总结内容。

第一部分：介绍
这是介绍内容。

第二部分：主体
这是主体内容。`,
    expected: {
      minSimilarity: 0.85,
      hasMovedParagraphs: true
    }
  },
  
  {
    id: 'markdown_blocks_same_structure',
    name: 'Markdown 块级结构相同',
    description: '相同的 Markdown 块结构，只有内容变化',
    oldText: `# 标题

## 小节一

- 列表项 1
- 列表项 2
- 列表项 3

\`\`\`python
print("hello")
\`\`\`

> 引用内容`,
    newText: `# 新标题

## 小节一

- 列表项 1 修改
- 新列表项
- 列表项 3

\`\`\`python
print("world")
\`\`\`

> 新引用内容`,
    expected: {
      minSimilarity: 0.5
    }
  },
  
  {
    id: 'partial_content_match',
    name: '部分内容匹配',
    description: '大部分内容相同，小部分修改',
    oldText: `这是一段很长的文本。
包含很多行。
大部分内容保持不变。
只有这行被修改。
其他内容都一样。
继续保持不变。`,
    newText: `这是一段很长的文本。
包含很多行。
大部分内容保持不变。
只有这行被修改成新内容。
其他内容都一样。
继续保持不变。`,
    expected: {
      minSimilarity: 0.7
    }
  },
  
  {
    id: 'table_cell_change',
    name: '表格单元格修改',
    description: '表格中只有单个单元格被修改，其他不变',
    oldText: `| Name | Age | City |
|------|-----|------|
| John | 30  | NYC  |
| Jane | 25  | LA   |
| Bob  | 35  | SF   |`,
    newText: `| Name | Age | City |
|------|-----|------|
| John | 30  | NYC  |
| Jane | 26  | LA   |
| Bob  | 35  | SF   |`,
    expected: {
      minSimilarity: 0.7,
      useMarkdownBlockMode: true
    }
  },
  
  {
    id: 'table_row_add',
    name: '表格新增行',
    description: '表格中新增一行',
    oldText: `| Name | Age |
|------|-----|
| John | 30  |
| Jane | 25  |`,
    newText: `| Name | Age |
|------|-----|
| John | 30  |
| Jane | 25  |
| Bob  | 35  |`,
    expected: {
      minSimilarity: 0.5,
      useMarkdownBlockMode: true
    }
  },
  
  {
    id: 'code_block_language_change_only',
    name: '代码块仅语言变化',
    description: '代码块内容完全相同，只是语言标记从 Python 改成 JavaScript',
    oldText: `\`\`\`python
def hello():
    print("Hello, World!")
    return True
\`\`\``,
    newText: `\`\`\`javascript
def hello():
    print("Hello, World!")
    return True
\`\`\``,
    expected: {
      minSimilarity: 0.75,
      useMarkdownBlockMode: true
    }
  },
  
  {
    id: 'code_block_content_change',
    name: '代码块内容变化',
    description: '代码块语言相同，内容有变化',
    oldText: `\`\`\`javascript
const greeting = "Hello";
console.log(greeting);
\`\`\``,
    newText: `\`\`\`javascript
const greeting = "World";
console.log(greeting);
\`\`\``,
    expected: {
      minSimilarity: 0.6,
      useMarkdownBlockMode: true
    }
  },
  
  {
    id: 'list_item_change',
    name: '列表项修改',
    description: '列表中只有一个项目被修改',
    oldText: `- 第一项内容
- 第二项内容
- 第三项内容`,
    newText: `- 第一项内容
- 第二项已修改
- 第三项内容`,
    expected: {
      minSimilarity: 0.5,
      useMarkdownBlockMode: true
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
