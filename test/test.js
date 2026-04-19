import http from 'http';
import { testCases, batchTestCases } from './testData.js';

const API_BASE = 'http://localhost:3000';

function httpRequest(options, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const response = {
            statusCode: res.statusCode,
            headers: res.headers,
            data: data ? JSON.parse(data) : null
          };
          resolve(response);
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            rawData: data,
            error: e.message
          });
        }
      });
    });

    req.on('error', (e) => {
      reject(e);
    });

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function healthCheck() {
  const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/health',
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    }
  };

  try {
    const response = await httpRequest(options);
    return response.statusCode === 200 && response.data && response.data.status === 'ok';
  } catch (e) {
    return false;
  }
}

async function callDiffApi(oldText, newText, options = {}) {
  const { 
    level = 'word', 
    format = 'json', 
    includeSimilarity = true,
    similarityOptions = {}
  } = options;
  
  const body = {
    oldText,
    newText,
    level,
    format,
    includeSimilarity,
    similarityOptions
  };

  const reqOptions = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/diff',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(JSON.stringify(body))
    }
  };

  return httpRequest(reqOptions, body);
}

async function callSimilarityApi(oldText, newText, options = {}) {
  const body = {
    oldText,
    newText,
    options
  };

  const reqOptions = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/similarity',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(JSON.stringify(body))
    }
  };

  return httpRequest(reqOptions, body);
}

async function callBatchApi(pairs, options = {}) {
  const { level = 'word', format = 'json', includeSimilarity = true } = options;
  
  const body = {
    pairs,
    level,
    format,
    includeSimilarity
  };

  const reqOptions = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/batch',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(JSON.stringify(body))
    }
  };

  return httpRequest(reqOptions, body);
}

function validateResult(testCase, result) {
  const issues = [];
  const { expected } = testCase;

  if (expected.similarity !== undefined && result.similarity) {
    const actualScore = result.similarity.score;
    const expectedScore = expected.similarity;
    const tolerance = 0.1;

    if (Math.abs(actualScore - expectedScore) > tolerance) {
      issues.push({
        type: 'similarity',
        expected: expectedScore,
        actual: actualScore,
        message: `相似度评分差异较大: 期望 ${expectedScore.toFixed(2)}, 实际 ${actualScore.toFixed(2)}`
      });
    }
  }

  if (expected.minSimilarity !== undefined && result.similarity) {
    const actualScore = result.similarity.score;
    if (actualScore < expected.minSimilarity) {
      issues.push({
        type: 'similarity_min',
        expected: expected.minSimilarity,
        actual: actualScore,
        message: `相似度评分低于最小值: 最低期望 ${expected.minSimilarity.toFixed(2)}, 实际 ${actualScore.toFixed(2)}`
      });
    }
  }

  if (expected.maxSimilarity !== undefined && result.similarity) {
    const actualScore = result.similarity.score;
    if (actualScore > expected.maxSimilarity) {
      issues.push({
        type: 'similarity_max',
        expected: expected.maxSimilarity,
        actual: actualScore,
        message: `相似度评分高于最大值: 最高期望 ${expected.maxSimilarity.toFixed(2)}, 实际 ${actualScore.toFixed(2)}`
      });
    }
  }

  if (expected.addedCount !== undefined && result.statistics) {
    const actual = result.statistics.added;
    if (actual !== expected.addedCount) {
      issues.push({
        type: 'added_count',
        expected: expected.addedCount,
        actual: actual,
        message: `新增内容数量不符: 期望 ${expected.addedCount}, 实际 ${actual}`
      });
    }
  }

  if (expected.removedCount !== undefined && result.statistics) {
    const actual = result.statistics.removed;
    if (actual !== expected.removedCount) {
      issues.push({
        type: 'removed_count',
        expected: expected.removedCount,
        actual: actual,
        message: `删除内容数量不符: 期望 ${expected.removedCount}, 实际 ${actual}`
      });
    }
  }

  if (expected.changeRatio !== undefined && result.statistics) {
    const actual = result.statistics.changeRatio;
    if (Math.abs(actual - expected.changeRatio) > 0.01) {
      issues.push({
        type: 'change_ratio',
        expected: expected.changeRatio,
        actual: actual,
        message: `变更率不符: 期望 ${expected.changeRatio.toFixed(2)}, 实际 ${actual.toFixed(2)}`
      });
    }
  }

  if (expected.hasMovedParagraphs !== undefined && result.similarity) {
    const hasMoved = result.similarity.paragraphAnalysis && 
                     result.similarity.paragraphAnalysis.movedParagraphs && 
                     result.similarity.paragraphAnalysis.movedParagraphs.length > 0;
    
    if (expected.hasMovedParagraphs && !hasMoved) {
      issues.push({
        type: 'moved_paragraphs',
        expected: true,
        actual: false,
        message: '未检测到移动的段落'
      });
    }
  }

  if (expected.shouldNotHaveMovedParagraphs !== undefined && expected.shouldNotHaveMovedParagraphs && result.similarity) {
    const hasMoved = result.similarity.paragraphAnalysis && 
                     result.similarity.paragraphAnalysis.movedParagraphs && 
                     result.similarity.paragraphAnalysis.movedParagraphs.length > 0;
    
    if (hasMoved) {
      const movedCount = result.similarity.paragraphAnalysis.movedParagraphs.length;
      issues.push({
        type: 'false_positive_moved',
        expected: 0,
        actual: movedCount,
        message: `误报：检测到 ${movedCount} 个移动的段落，但不应检测到任何移动段落`
      });
    }
  }

  if (expected.shouldHaveDeletedParagraphs !== undefined && expected.shouldHaveDeletedParagraphs && result.similarity) {
    const hasDeleted = result.similarity.paragraphAnalysis && 
                       result.similarity.paragraphAnalysis.deletedParagraphs && 
                       result.similarity.paragraphAnalysis.deletedParagraphs.length > 0;
    
    if (!hasDeleted) {
      issues.push({
        type: 'missing_deleted',
        expected: true,
        actual: false,
        message: '未检测到删除的段落'
      });
    }
  }

  if (expected.shouldHaveAddedParagraphs !== undefined && expected.shouldHaveAddedParagraphs && result.similarity) {
    const hasAdded = result.similarity.paragraphAnalysis && 
                     result.similarity.paragraphAnalysis.addedParagraphs && 
                     result.similarity.paragraphAnalysis.addedParagraphs.length > 0;
    
    if (!hasAdded) {
      issues.push({
        type: 'missing_added',
        expected: true,
        actual: false,
        message: '未检测到新增的段落'
      });
    }
  }

  return {
    passed: issues.length === 0,
    issues
  };
}

function printTestResult(testCase, result, validation, startTime) {
  const duration = Date.now() - startTime;
  const status = validation.passed ? '✓ PASS' : '✗ FAIL';
  const statusColor = validation.passed ? '\x1b[32m' : '\x1b[31m';
  const resetColor = '\x1b[0m';

  console.log(`\n${statusColor}${status}${resetColor} [${testCase.id}] ${testCase.name}`);
  console.log(`  描述: ${testCase.description}`);
  console.log(`  耗时: ${duration}ms`);

  if (result && result.similarity) {
    console.log(`  相似度评分: ${result.similarity.score.toFixed(4)}`);
    console.log(`    - 编辑相似度: ${result.similarity.components.editSimilarity.toFixed(4)}`);
    console.log(`    - Jaccard相似度: ${result.similarity.components.jaccardSimilarity.toFixed(4)}`);
    console.log(`    - 余弦相似度: ${result.similarity.components.cosineSimilarity.toFixed(4)}`);
    console.log(`    - 长度稳定性: ${result.similarity.components.lengthStability.toFixed(4)}`);
  }

  if (result && result.statistics) {
    console.log(`  统计信息:`);
    console.log(`    - 新增: ${result.statistics.added}`);
    console.log(`    - 删除: ${result.statistics.removed}`);
    console.log(`    - 未变: ${result.statistics.unchanged}`);
    console.log(`    - 变更率: ${(result.statistics.changeRatio * 100).toFixed(1)}%`);
  }

  if (result && result.similarity && result.similarity.paragraphAnalysis) {
    const movedCount = result.similarity.paragraphAnalysis.movedParagraphs?.length || 0;
    if (movedCount > 0) {
      console.log(`  检测到 ${movedCount} 个移动的段落`);
    }
  }

  if (!validation.passed && validation.issues.length > 0) {
    console.log(`  问题:`);
    validation.issues.forEach((issue, i) => {
      console.log(`    ${i + 1}. ${issue.message}`);
    });
  }
}

function printSummary(results) {
  const passed = results.filter(r => r.validation.passed).length;
  const failed = results.filter(r => !r.validation.passed).length;
  const total = results.length;

  console.log('\n' + '='.repeat(60));
  console.log('测试结果汇总');
  console.log('='.repeat(60));
  console.log(`  总测试数: ${total}`);
  console.log(`  通过: ${passed}`);
  console.log(`  失败: ${failed}`);
  console.log(`  通过率: ${total > 0 ? ((passed / total) * 100).toFixed(1) : 0}%`);

  if (failed > 0) {
    console.log('\n  失败的测试:');
    results.filter(r => !r.validation.passed).forEach(r => {
      console.log(`    - [${r.testCase.id}] ${r.testCase.name}`);
      r.validation.issues.forEach(issue => {
        console.log(`      * ${issue.message}`);
      });
    });
  }
  console.log('='.repeat(60));
}

async function runAllTests() {
  console.log('检查 API 服务是否运行...');
  
  const isRunning = await healthCheck();
  if (!isRunning) {
    console.error('错误: API 服务未运行。请先运行 "npm start" 启动服务器。');
    process.exit(1);
  }

  console.log('API 服务运行正常，开始测试...\n');

  const results = [];

  for (const testCase of testCases) {
    const startTime = Date.now();
    
    try {
      const similarityOptions = {};
      if (testCase.expected.useMarkdownBlockMode) {
        similarityOptions.markdownBlockMode = true;
      }
      
      const response = await callDiffApi(
        testCase.oldText, 
        testCase.newText,
        { 
          level: 'word', 
          format: 'json', 
          includeSimilarity: true,
          similarityOptions
        }
      );

      if (response.statusCode !== 200) {
        results.push({
          testCase,
          result: null,
          validation: {
            passed: false,
            issues: [{
              type: 'api_error',
              message: `API 返回错误状态码: ${response.statusCode}`
            }]
          },
          duration: Date.now() - startTime
        });
        continue;
      }

      const result = response.data;
      const validation = validateResult(testCase, result);

      results.push({
        testCase,
        result,
        validation,
        duration: Date.now() - startTime
      });

      printTestResult(testCase, result, validation, startTime);
    } catch (error) {
      results.push({
        testCase,
        result: null,
        validation: {
          passed: false,
          issues: [{
            type: 'exception',
            message: `测试执行异常: ${error.message}`
          }]
        },
        duration: Date.now() - startTime
      });
    }
  }

  console.log('\n' + '-'.repeat(60));
  console.log('测试特殊格式输出...');
  
  const firstTestCase = testCases[0];
  
  console.log('\n测试 Unified Diff 格式:');
  const unifiedResponse = await callDiffApi(
    firstTestCase.oldText,
    firstTestCase.newText,
    { level: 'line', format: 'unified', includeSimilarity: false }
  );
  if (unifiedResponse.statusCode === 200 && unifiedResponse.data.diff) {
    console.log('✓ Unified Diff 格式输出正常');
    console.log('示例输出:');
    console.log(unifiedResponse.data.diff.substring(0, 300) + '...');
  } else {
    console.log('✗ Unified Diff 格式输出失败');
  }

  console.log('\n测试 HTML 格式:');
  const htmlResponse = await callDiffApi(
    testCases[1].oldText,
    testCases[1].newText,
    { level: 'word', format: 'html', includeSimilarity: false }
  );
  if (htmlResponse.statusCode === 200 && htmlResponse.data.diff) {
    console.log('✓ HTML 格式输出正常');
    console.log('示例输出:');
    console.log(htmlResponse.data.diff.substring(0, 200) + '...');
  } else {
    console.log('✗ HTML 格式输出失败');
  }

  console.log('\n' + '-'.repeat(60));
  console.log('测试批量处理 API...');
  
  const batchResponse = await callBatchApi(
    batchTestCases.slice(0, 3),
    { level: 'word', format: 'json', includeSimilarity: true }
  );
  
  if (batchResponse.statusCode === 200 && batchResponse.data.results) {
    console.log(`✓ 批量处理 API 正常，处理了 ${batchResponse.data.results.length} 个文本对`);
  } else {
    console.log('✗ 批量处理 API 失败');
  }

  console.log('\n' + '-'.repeat(60));
  console.log('测试相似度 API...');
  
  const similarityResponse = await callSimilarityApi(
    testCases[0].oldText,
    testCases[0].newText
  );
  
  if (similarityResponse.statusCode === 200 && similarityResponse.data.score !== undefined) {
    console.log(`✓ 相似度 API 正常，评分: ${similarityResponse.data.score.toFixed(4)}`);
  } else {
    console.log('✗ 相似度 API 失败');
  }

  printSummary(results);

  const passed = results.filter(r => r.validation.passed).length;
  const total = results.length;
  
  if (passed === total) {
    console.log('\n\x1b[32m所有测试通过!\x1b[0m');
    process.exit(0);
  } else {
    console.log('\n\x1b[31m部分测试失败，请检查上述问题。\x1b[0m');
    process.exit(1);
  }
}

runAllTests().catch(error => {
  console.error('测试执行失败:', error);
  process.exit(1);
});
