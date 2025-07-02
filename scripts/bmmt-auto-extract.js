#!/usr/bin/env node

/**
 * BMMT PDF自动提取工具
 * 自动从PDF中提取题目并生成可导入的JSON
 */

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

// BMMT competition ID
const COMPETITION_ID = 12;
const BMMT_FOLDER = '/Users/touchskyer/Documents/果果学习/Math/竞赛/BmMT';

// 提取PDF文本
async function extractPdfText(pdfPath) {
  try {
    // 使用pdftotext命令行工具
    const { stdout } = await execPromise(`pdftotext -layout "${pdfPath}" -`);
    return stdout;
  } catch (error) {
    console.error(`Error extracting PDF ${pdfPath}:`, error.message);
    // 如果pdftotext不可用，尝试使用Python
    try {
      const pythonScript = `
import sys
import PyPDF2

def extract_text(pdf_path):
    with open(pdf_path, 'rb') as file:
        reader = PyPDF2.PdfReader(file)
        text = ''
        for page in reader.pages:
            text += page.extract_text() + '\\n'
    return text

print(extract_text("${pdfPath}"))
`;
      const { stdout } = await execPromise(`python3 -c '${pythonScript}'`);
      return stdout;
    } catch (pyError) {
      console.error('Python extraction also failed:', pyError.message);
      return null;
    }
  }
}

// 解析题目文本
function parseProblems(text, type) {
  const problems = [];
  
  // 不同类型的题目有不同的格式
  let problemRegex;
  if (type === 'Individual') {
    // Individual通常是 1. 2. 3. 等格式
    problemRegex = /(\d+)\.\s*([^]*?)(?=\d+\.|$)/g;
  } else {
    // Team/Speed等可能用Problem 1, Problem 2格式
    problemRegex = /Problem\s+(\d+)[:\.]?\s*([^]*?)(?=Problem\s+\d+|$)/gi;
  }
  
  let match;
  while ((match = problemRegex.exec(text)) !== null) {
    const problemNumber = parseInt(match[1]);
    const problemText = match[2].trim();
    
    if (problemText.length > 10) { // 过滤掉太短的匹配
      problems.push({
        number: problemNumber,
        text: cleanProblemText(problemText)
      });
    }
  }
  
  // 如果第一种方式没找到，尝试其他格式
  if (problems.length === 0) {
    // 尝试按段落分割
    const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 20);
    paragraphs.forEach((para, index) => {
      if (para.match(/^\d+\./) || para.match(/^Problem\s+\d+/i)) {
        problems.push({
          number: index + 1,
          text: cleanProblemText(para)
        });
      }
    });
  }
  
  return problems;
}

// 清理题目文本
function cleanProblemText(text) {
  return text
    .replace(/\s+/g, ' ') // 多个空格变一个
    .replace(/\n/g, ' ') // 换行变空格
    .replace(/\s*\.\s*$/, '.') // 清理末尾
    .trim();
}

// 解析答案
function parseAnswers(text) {
  const answers = {};
  
  // 尝试多种答案格式
  const patterns = [
    /(\d+)\.\s*([A-E]|[\d\-\.\/]+|\$[^$]+\$)/g, // 1. A 或 1. 42 或 1. $\frac{1}{2}$
    /Problem\s+(\d+):\s*([A-E]|[\d\-\.\/]+|\$[^$]+\$)/gi, // Problem 1: A
    /Answer\s+to\s+Problem\s+(\d+):\s*([^\n]+)/gi // Answer to Problem 1: 42
  ];
  
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const problemNumber = parseInt(match[1]);
      const answer = match[2].trim();
      answers[problemNumber] = answer;
    }
  }
  
  return answers;
}

// 解析解答
function parseSolutions(text) {
  const solutions = {};
  
  // 解答通常更长，按Problem分割
  const solutionRegex = /(?:Problem|Solution)\s+(\d+)[:\.]?\s*([^]*?)(?=(?:Problem|Solution)\s+\d+|$)/gi;
  
  let match;
  while ((match = solutionRegex.exec(text)) !== null) {
    const problemNumber = parseInt(match[1]);
    const solutionText = match[2].trim();
    
    if (solutionText.length > 20) {
      solutions[problemNumber] = cleanProblemText(solutionText);
    }
  }
  
  return solutions;
}

// 转换为LaTeX格式
function convertToLatex(text) {
  return text
    // 分数
    .replace(/(\d+)\/(\d+)/g, '\\frac{$1}{$2}')
    // 上标
    .replace(/\^(\d+)/g, '^{$1}')
    .replace(/\^(\w)/g, '^$1')
    // 下标
    .replace(/_(\d+)/g, '_{$1}')
    .replace(/_(\w)/g, '_$1')
    // 平方根
    .replace(/sqrt\(([^)]+)\)/gi, '\\sqrt{$1}')
    // 常见符号
    .replace(/>=|≥/g, '\\geq')
    .replace(/<=|≤/g, '\\leq')
    .replace(/!=|≠/g, '\\neq')
    .replace(/\.\.\./g, '\\ldots')
    // 数学环境
    .replace(/\$([^$]+)\$/g, '$$$1$$'); // 确保数学模式
}

// 估算难度
function estimateDifficulty(problemNumber, type, text) {
  let difficulty = 3; // 默认中等
  
  // 根据类型调整
  if (type === 'Speed') difficulty = 2;
  else if (type === 'Team' || type === 'Puzzle') difficulty = 4;
  
  // 根据题号调整
  if (problemNumber > 15) difficulty += 1;
  else if (problemNumber > 10) difficulty += 0.5;
  
  // 根据关键词调整
  if (text.match(/prove|show that|find all/i)) difficulty += 0.5;
  if (text.match(/exists|for all|if and only if/i)) difficulty += 0.5;
  
  return Math.min(5, Math.max(1, Math.round(difficulty)));
}

// 推测题目主题
function inferTopics(text) {
  const topics = [];
  const textLower = text.toLowerCase();
  
  if (textLower.match(/equation|polynomial|function|solve|factor/)) topics.push('algebra');
  if (textLower.match(/triangle|circle|angle|area|perimeter|polygon/)) topics.push('geometry');
  if (textLower.match(/divisible|prime|factor|gcd|lcm|modulo|integer/)) topics.push('number_theory');
  if (textLower.match(/count|arrange|choose|permutation|combination|ways/)) topics.push('combinatorics');
  if (textLower.match(/sequence|series|sum|pattern/)) topics.push('sequences_series');
  if (textLower.match(/probability|expected|random/)) topics.push('probability');
  
  return topics.length > 0 ? topics : ['algebra']; // 默认代数
}

// 生成题目JSON
function generateProblemJson(problemData, type, year, answerData, solutionData) {
  const { number, text } = problemData;
  const answer = answerData[number] || '[NEED MANUAL CHECK]';
  const solution = solutionData[number] || '';
  
  return {
    id: uuidv4(),
    content: {
      problem: {
        description: convertToLatex(text),
        images: [],
        type: answer.match(/^[A-E]$/) ? 'multiple_choice' : 'free_response',
        options: answer.match(/^[A-E]$/) ? [
          { id: "A", content: "[需要手动填充选项内容]" },
          { id: "B", content: "[需要手动填充选项内容]" },
          { id: "C", content: "[需要手动填充选项内容]" },
          { id: "D", content: "[需要手动填充选项内容]" },
          { id: "E", content: "[需要手动填充选项内容]" }
        ] : undefined
      },
      solution: {
        answer: answer,
        explanation: convertToLatex(solution),
        steps: []
      }
    },
    metadata: {
      source: {
        competition: "BmMT",
        year: year,
        round: type,
        problem_number: number,
        original_filename: `BMMT-${year}_${type}_Problem.pdf`
      },
      difficulty_level: estimateDifficulty(number, type, text),
      topics: inferTopics(text),
      techniques: [],
      time_estimate: type === 'Speed' ? 2 : 5,
      educational_value: {
        concepts: [],
        common_mistakes: [],
        prerequisites: []
      }
    },
    knowledge_tags: inferTopics(text),
    category: "competition"
  };
}

// 处理单个年份的单个类型
async function processYearType(year, type) {
  console.log(`\n处理 ${year} ${type}...`);
  
  const yearFolder = path.join(BMMT_FOLDER, `BMMT-${year}`);
  const problemPdf = path.join(yearFolder, `BMMT-${year}_${type}_Problem.pdf`);
  const answerPdf = path.join(yearFolder, `BMMT-${year}_${type}_Answer.pdf`);
  const solutionPdf = path.join(yearFolder, `BMMT-${year}_${type}_Solution.pdf`);
  
  // 检查文件是否存在
  if (!fs.existsSync(problemPdf)) {
    // 尝试其他可能的文件名
    const altProblemPdf = path.join(yearFolder, `BMMT-${year}_${type.toLowerCase()}-problems.pdf`);
    if (fs.existsSync(altProblemPdf)) {
      console.log(`使用替代文件: ${altProblemPdf}`);
      return processYearType(year, type); // 递归处理
    }
    console.log(`未找到题目PDF: ${problemPdf}`);
    return [];
  }
  
  // 提取文本
  const problemText = await extractPdfText(problemPdf);
  if (!problemText) {
    console.log(`无法提取题目文本: ${problemPdf}`);
    return [];
  }
  
  let answerText = '';
  if (fs.existsSync(answerPdf)) {
    answerText = await extractPdfText(answerPdf) || '';
  }
  
  let solutionText = '';
  if (fs.existsSync(solutionPdf)) {
    solutionText = await extractPdfText(solutionPdf) || '';
  }
  
  // 解析内容
  const problems = parseProblems(problemText, type);
  const answers = parseAnswers(answerText || solutionText); // 答案可能在solution里
  const solutions = parseSolutions(solutionText);
  
  console.log(`找到 ${problems.length} 道题目`);
  
  // 生成JSON
  const problemJsons = problems.map(problem => 
    generateProblemJson(problem, type, year, answers, solutions)
  );
  
  return problemJsons;
}

// 处理整个年份
async function processYear(year) {
  console.log(`\n===== 处理 BMMT ${year} =====`);
  
  const types = ['Individual', 'Team', 'Speed', 'Puzzle'];
  const allProblems = {};
  
  for (const type of types) {
    const problems = await processYearType(year, type);
    if (problems.length > 0) {
      allProblems[type.toLowerCase()] = problems;
    }
  }
  
  // 生成考试JSON
  const examId = uuidv4();
  const examJson = {
    exam: {
      id: examId,
      competition_id: COMPETITION_ID,
      year: year,
      paper_type: 'Final',
      duration_minutes: 180, // 3小时
      metadata: {
        total_problems: Object.values(allProblems).flat().length,
        rounds: Object.keys(allProblems)
      }
    },
    exam_details: [
      {
        exam_id: examId,
        exam_type: "official",
        language: "en",
        title: `BMMT ${year}`,
        description: `Berkeley Math Tournament ${year}`
      },
      {
        exam_id: examId,
        exam_type: "official", 
        language: "zh",
        title: `伯克利数学竞赛 ${year}`,
        description: `伯克利数学锦标赛 ${year} 年度赛`
      }
    ],
    problems: allProblems
  };
  
  // 保存文件
  const outputDir = path.join(__dirname, 'bmmt-auto-import', String(year));
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  const outputFile = path.join(outputDir, `bmmt-${year}-complete.json`);
  fs.writeFileSync(outputFile, JSON.stringify(examJson, null, 2));
  console.log(`已保存: ${outputFile}`);
  
  return examJson;
}

// 主函数
async function main() {
  console.log('开始自动提取BMMT题目...\n');
  
  // 检查是否有必要的工具
  try {
    await execPromise('which pdftotext');
    console.log('✓ 找到pdftotext工具');
  } catch {
    console.log('⚠️  未找到pdftotext工具，将尝试使用Python方法');
    console.log('建议安装: brew install poppler (Mac) 或 apt-get install poppler-utils (Linux)');
  }
  
  const years = [2024, 2023, 2022, 2021];
  
  for (const year of years) {
    try {
      await processYear(year);
    } catch (error) {
      console.error(`处理 ${year} 时出错:`, error);
    }
  }
  
  console.log('\n===== 提取完成 =====');
  console.log('请检查生成的JSON文件，可能需要手动调整：');
  console.log('1. 选择题的选项内容');
  console.log('2. 复杂的数学公式格式');
  console.log('3. 包含图片的题目');
  console.log('4. 答案和解答的准确性');
}

// 如果直接运行
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { processYear, processYearType };