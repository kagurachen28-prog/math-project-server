const templates = {
  // 数列相关模板保持不变...同之前的代码...

  // 求和公式相关模板
  summation: {
    en: {
      basic: {
        question: "Find the sum of the first {n} {type} numbers.",
        solution: "Using the formula for sum of {type} numbers:\n$$ {formula} $$\nWhere $$ n = {n} $$\n$$ {calculation} = {result} $$\nThe answer is \\boxed{{answer}}."
      }
    },
    cn: {
      basic: {
        question: "求前{n}个{type}数的和。",
        solution: "使用{type}数求和公式：\n$$ {formula} $$\n其中 $$ n = {n} $$\n$$ {calculation} = {result} $$\n答案是 \\boxed{{answer}}。"
      }
    }
  },

  // 分式分解相关模板
  fraction: {
    en: {
      basic: {
        question: "Decompose the fraction {fraction} into partial fractions.",
        solution: "Let's solve this step by step:\n1) {step1}\n2) {step2}\n3) {step3}\nThe answer is \\boxed{{answer}}."
      }
    },
    cn: {
      basic: {
        question: "将分式 {fraction} 进行部分分式分解。",
        solution: "让我们逐步解决：\n1) {step1}\n2) {step2}\n3) {step3}\n答案是 \\boxed{{answer}}。"
      }
    }
  },

  // 速度问题模板
  speed: {
    en: {
      basic: {
        question: "A car travels {distance} km in {time} hours. What is the average speed?",
        solution: "Using the formula: Speed = Distance/Time\n$$ Speed = \\frac{{{distance}}}{{{time}}} = {result} $$\nThe answer is \\boxed{{answer}} km/h."
      },
      complex: {
        question: "A car travels at {speed1} km/h for {time1} hours and {speed2} km/h for {time2} hours. What is the average speed for the entire journey?",
        solution: "Let's solve this step by step:\n1) Total distance = {speed1}×{time1} + {speed2}×{time2} = {totalDist} km\n2) Total time = {time1} + {time2} = {totalTime} hours\n3) Average speed = {totalDist}/{totalTime} = {result} km/h\nThe answer is \\boxed{{answer}}."
      }
    },
    cn: {
      basic: {
        question: "一辆汽车行驶{distance}千米用了{time}小时。求平均速度。",
        solution: "使用公式：速度 = 路程/时间\n$$ 速度 = \\frac{{{distance}}}{{{time}}} = {result} $$\n答案是 \\boxed{{answer}} 千米/小时。"
      },
      complex: {
        question: "一辆汽车以{speed1}千米/小时的速度行驶了{time1}小时，然后以{speed2}千米/小时的速度行驶了{time2}小时。求整个行程的平均速度。",
        solution: "让我们逐步解决：\n1) 总路程 = {speed1}×{time1} + {speed2}×{time2} = {totalDist} 千米\n2) 总时间 = {time1} + {time2} = {totalTime} 小时\n3) 平均速度 = {totalDist}/{totalTime} = {result} 千米/小时\n答案是 \\boxed{{answer}}。"
      }
    }
  }
};

// 工具函数保持不变...

function generateExamplesForTopic(topic, isEnglish = true) {
  const examples = [];
  const lang = isEnglish ? 'en' : 'cn';

  // 增加模板匹配逻辑
  if (topic.toLowerCase().includes('sum of numbers') || topic.includes('求和公式')) {
    const values = {
      n: randomInt(5, 10),
      type: isEnglish ? 'natural' : '自然',
      formula: '\\sum_{i=1}^n i = \\frac{n(n+1)}{2}',
      calculation: `\\frac{${randomInt(5, 10)}(${randomInt(5, 10)}+1)}{2}`,
      result: '45',
      answer: 'C'
    };
    examples.push(generateExample(templates.summation[lang].basic, values));
  }
  else if (topic.toLowerCase().includes('partial fraction') || topic.includes('分式分解')) {
    const values = {
      fraction: '\\frac{x+1}{x^2-1}',
      step1: 'Set up the decomposition: \\frac{x+1}{x^2-1} = \\frac{A}{x-1} + \\frac{B}{x+1}',
      step2: 'Multiply both sides by (x^2-1)',
      step3: 'Compare coefficients',
      result: '\\frac{1}{x-1} + \\frac{0}{x+1}',
      answer: 'B'
    };
    examples.push(generateExample(templates.fraction[lang].basic, values));
  }
  else if (topic.toLowerCase().includes('speed') || topic.includes('速度')) {
    const values = {
      distance: randomInt(100, 300),
      time: randomInt(2, 5),
      result: '60',
      answer: 'C'
    };
    examples.push(generateExample(templates.speed[lang].basic, values));
  }
  // 保持之前的模板匹配逻辑...

  return examples;
}

// 辅助函数：根据模板生成题目
function generateExample(template, values) {
  return {
    options: {
      "A": `${parseInt(values.result) - 2}`,
      "B": `${parseInt(values.result) - 1}`,
      "C": `${values.result}`,
      "D": `${parseInt(values.result) + 1}`,
      "E": `${parseInt(values.result) + 2}`
    },
    question: formatTemplate(template.question, values),
    solution: formatTemplate(template.solution, values)
  };
}

module.exports = {
  generateExamplesForTopic
};
