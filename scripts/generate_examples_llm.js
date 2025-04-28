const db = require('../data/db');
const fetch = require('node-fetch');

function sanitizeJsonString(str) {
  try {
    console.log('Original string:', str);

    // 1. 移除markdown代码块标记
    str = str.replace(/```(json)?\n?|\n?```/g, '');
    console.log('After removing code blocks:', str);

    // 2. 提取JSON对象
    const jsonMatch = str.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.log('No JSON object found in string');
      return null;
    }
    str = jsonMatch[0];
    console.log('Extracted JSON object:', str);

    // 3. 清理控制字符和不可见字符
    str = str.replace(/[\x00-\x1F\x7F-\x9F]/g, '');
    console.log('After cleaning control characters:', str);

    return str;
  } catch (error) {
    console.error('Error in sanitizeJsonString:', error);
    return null;
  }
}

async function generateMathExample(title, langCode) {
  const prompt = langCode === 'cn' 
    ? `你是一个数学老师。请为数学概念"${title}"创建一道选择题。
按照下面的格式返回一个JSON对象：

{
  "question": "在这里写题目内容",
  "options": {
    "A": "在这里写选项A",
    "B": "在这里写选项B",
    "C": "在这里写选项C",
    "D": "在这里写选项D",
    "E": "在这里写选项E"
  },
  "solution": "在这里写解题步骤"
}

注意事项：
1. 不要返回任何其他内容，只返回JSON对象
2. 确保所有值都是简单的字符串
3. 避免使用特殊字符，包括反斜线和控制字符`
    : `You are a math teacher. Please create a multiple choice question for the mathematical concept "${title}".
Return a JSON object in this format:

{
  "question": "write question content here",
  "options": {
    "A": "write option A here",
    "B": "write option B here",
    "C": "write option C here",
    "D": "write option D here",
    "E": "write option E here"
  },
  "solution": "write solution steps here"
}

Notes:
1. Return only the JSON object, no other content
2. Ensure all values are simple strings
3. Avoid special characters including backslashes and control characters`;

  try {
    console.log('Sending prompt for:', title, langCode);
    
    const response = await fetch('http://192.168.110.180:11434/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer dummy-key'
      },
      body: JSON.stringify({
        model: 'deepseek-v3',
        messages: [{
          role: 'user',
          content: prompt
        }]
      })
    });

    const data = await response.json();
    console.log('LLM Response:', data);
    
    let content = data.choices[0].message.content;
    console.log('Raw content from LLM:', content);
    
    // 清理和标准化JSON字符串
    const cleanedContent = sanitizeJsonString(content);
    if (!cleanedContent) {
      console.error('Failed to sanitize content');
      return null;
    }
    
    try {
      return JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error('Parse error:', parseError);
      console.error('Failed content:', cleanedContent);
      return null;
    }
  } catch (error) {
    console.error('Error calling LLM API:', error);
    return null;
  }
}

async function findNullExamples(limit = 50) {
  try {
    const rows = await db.queryAsync(
      `SELECT DISTINCT kpi1.id, kpi1.title, kpi1.lang_code, kpi1.knowledge_point_id,
              kpi2.id as paired_id, kpi2.title as paired_title, kpi2.lang_code as paired_lang_code
       FROM knowledge_points_i18n kpi1
       JOIN knowledge_points_i18n kpi2 
       ON kpi1.knowledge_point_id = kpi2.knowledge_point_id AND kpi1.lang_code != kpi2.lang_code
       WHERE kpi1.examples IS NULL AND kpi1.lang_code = 'en'
       ORDER BY kpi1.knowledge_point_id
       LIMIT ?`,
      [limit]
    );
    return rows;
  } catch (err) {
    console.error('Error finding null examples:', err);
    return [];
  }
}

async function updateExamples(knowledgePoint) {
  try {
    // 为每个知识点生成3道题目
    const englishExamples = [];
    const chineseExamples = [];
    
    for (let i = 0; i < 3; i++) {
      console.log(`\nGenerating example ${i+1} for "${knowledgePoint.title}"...`);
      
      const engExample = await generateMathExample(knowledgePoint.title, 'en');
      const cnExample = await generateMathExample(knowledgePoint.paired_title, 'cn');
      
      if (engExample) {
        console.log('Successfully generated English example');
        englishExamples.push(engExample);
      }
      if (cnExample) {
        console.log('Successfully generated Chinese example');
        chineseExamples.push(cnExample);
      }
      
      // 添加延迟以避免请求过快
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    if (englishExamples.length > 0) {
      // Update English version
      await db.queryAsync(
        'UPDATE knowledge_points_i18n SET examples = ? WHERE id = ?',
        [JSON.stringify(englishExamples), knowledgePoint.id]
      );

      // Update Chinese version
      await db.queryAsync(
        'UPDATE knowledge_points_i18n SET examples = ? WHERE id = ?',
        [JSON.stringify(chineseExamples), knowledgePoint.paired_id]
      );

      console.log(`Updated examples for "${knowledgePoint.title}" (${knowledgePoint.knowledge_point_id})`);
    } else {
      console.log(`Failed to generate examples for "${knowledgePoint.title}"`);
    }
  } catch (err) {
    console.error(`Error updating examples for ${knowledgePoint.title}:`, err);
  }
}

async function batchUpdate() {
  try {
    const points = await findNullExamples(50);
    if (points.length === 0) {
      console.log('No more records found with NULL examples');
      return;
    }

    console.log(`\nFound ${points.length} knowledge points to update:`);
    for (const point of points) {
      console.log(`- ${point.title} (${point.knowledge_point_id})`);
    }
    
    for (const point of points) {
      await updateExamples(point);
      // 每个知识点处理完后添加一些延迟
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    console.log('\nAll updates completed. Remaining null examples:');
    const remaining = await db.queryAsync(
      'SELECT COUNT(*) as count FROM knowledge_points_i18n WHERE examples IS NULL'
    );
    console.log(`${remaining[0].count} records still need examples`);
  } catch (err) {
    console.error('Error in batch update:', err);
  } finally {
    process.exit(0);
  }
}

// 添加错误处理
process.on('unhandledRejection', (error) => {
  console.error('Unhandled rejection:', error);
  process.exit(1);
});

// 执行批量更新
batchUpdate();
