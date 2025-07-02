#!/usr/bin/env node

/**
 * BMMT PDF Extraction Helper
 * 
 * This script helps organize and track the extraction process
 */

const fs = require('fs');
const path = require('path');

// Create extraction tracking template
function createExtractionTemplate(year) {
  const template = {
    year: year,
    extraction_date: new Date().toISOString(),
    rounds: {
      individual: {
        problems_pdf: `BMMT-${year}_Individual_Problem.pdf`,
        solutions_pdf: `BMMT-${year}_Individual_Solution.pdf`,
        total_problems: 20,
        extracted: []
      },
      team: {
        problems_pdf: `BMMT-${year}_Team_Problem.pdf`,
        solutions_pdf: `BMMT-${year}_Team_Solution.pdf`,
        total_problems: 10,
        extracted: []
      },
      speed: {
        problems_pdf: `BMMT-${year}_Speed_Problem.pdf`,
        solutions_pdf: `BMMT-${year}_Speed_Solution.pdf`,
        total_problems: 10,
        extracted: []
      },
      puzzle: {
        problems_pdf: `BMMT-${year}_Puzzle_Problem.pdf`,
        solutions_pdf: `BMMT-${year}_Puzzle_Solution.pdf`,
        total_problems: 10,
        extracted: []
      }
    },
    notes: ""
  };
  
  const filename = path.join(__dirname, String(year), `extraction-progress.json`);
  fs.writeFileSync(filename, JSON.stringify(template, null, 2));
  console.log(`Created extraction template: ${filename}`);
}

// Topic categorization helper
const TOPIC_CLASSIFIER = {
  algebra: [
    'equation', 'polynomial', 'function', 'quadratic', 'linear', 'system',
    'inequality', 'absolute value', 'expression', 'factor', 'root'
  ],
  geometry: [
    'triangle', 'circle', 'angle', 'area', 'perimeter', 'polygon', 'point',
    'line', 'parallel', 'perpendicular', 'similar', 'congruent', 'coordinate'
  ],
  number_theory: [
    'divisible', 'prime', 'factor', 'gcd', 'lcm', 'modulo', 'remainder',
    'integer', 'digit', 'divisor', 'multiple', 'congruent'
  ],
  combinatorics: [
    'count', 'arrange', 'choose', 'permutation', 'combination', 'probability',
    'ways', 'order', 'select', 'distribute'
  ],
  sequences_series: [
    'sequence', 'series', 'term', 'sum', 'arithmetic', 'geometric',
    'recurrence', 'pattern', 'nth term'
  ]
};

// Suggest topics based on problem text
function suggestTopics(problemText) {
  const text = problemText.toLowerCase();
  const suggestions = [];
  
  for (const [topic, keywords] of Object.entries(TOPIC_CLASSIFIER)) {
    if (keywords.some(keyword => text.includes(keyword))) {
      suggestions.push(topic);
    }
  }
  
  return suggestions.length > 0 ? suggestions : ['algebra']; // Default to algebra
}

// Estimate difficulty based on problem characteristics
function estimateDifficulty(problemNumber, round, problemText) {
  let baseDifficulty = 3; // Medium by default
  
  // Adjust based on round
  if (round === 'speed') baseDifficulty = 2;
  else if (round === 'team' || round === 'puzzle') baseDifficulty = 4;
  
  // Adjust based on problem number (later problems are harder)
  if (problemNumber > 15) baseDifficulty += 1;
  else if (problemNumber > 10) baseDifficulty += 0.5;
  
  // Adjust based on complexity indicators
  const complexityIndicators = [
    'prove', 'all possible', 'general formula', 'infinitely many',
    'exists', 'for all', 'if and only if'
  ];
  
  if (complexityIndicators.some(indicator => problemText.toLowerCase().includes(indicator))) {
    baseDifficulty += 0.5;
  }
  
  // Cap at 1-5 range
  return Math.max(1, Math.min(5, Math.round(baseDifficulty)));
}

// Create a conversion checklist
function createConversionChecklist() {
  const checklist = `# BMMT Conversion Checklist

## Before Starting
- [ ] Have all PDF files ready
- [ ] JSON editor/validator ready
- [ ] LaTeX reference available

## For Each Problem
- [ ] Copy problem text exactly
- [ ] Convert all math to LaTeX notation
- [ ] Identify problem type (MC/FR)
- [ ] Copy answer from solution
- [ ] Copy solution explanation
- [ ] Add solution steps if clear
- [ ] Estimate difficulty (1-5)
- [ ] Tag main topics
- [ ] Identify key techniques
- [ ] Add knowledge tags
- [ ] Note any diagrams needed

## LaTeX Quick Reference
- Fractions: \\frac{a}{b}
- Square root: \\sqrt{x}
- Exponents: x^n
- Subscripts: a_n
- Summation: \\sum_{i=1}^{n}
- Binomial: \\binom{n}{k}
- Congruence: a \\equiv b \\pmod{n}
- Set notation: \\{x \\mid x > 0\\}
- Floor/Ceiling: \\lfloor x \\rfloor, \\lceil x \\rceil

## Common BMMT Topics
- Algebra (equations, polynomials)
- Geometry (triangles, circles)
- Number Theory (divisibility, primes)
- Combinatorics (counting, probability)
- Sequences and Series

## After Completion
- [ ] Validate all JSON files
- [ ] Check LaTeX rendering
- [ ] Verify answer accuracy
- [ ] Run import script
- [ ] Test imported problems
`;

  fs.writeFileSync(path.join(__dirname, 'conversion-checklist.md'), checklist);
  console.log('Created conversion checklist');
}

// Main execution
function main() {
  const years = [2024, 2023, 2022, 2021];
  
  console.log('Creating extraction helpers...\n');
  
  // Create extraction templates
  years.forEach(year => {
    createExtractionTemplate(year);
  });
  
  // Create conversion checklist
  createConversionChecklist();
  
  console.log('\n=== Helper Tools Created ===');
  console.log('\nTools available:');
  console.log('1. extraction-progress.json - Track your progress');
  console.log('2. conversion-checklist.md - Step-by-step guide');
  console.log('\nExample usage for topic suggestion:');
  
  // Example
  const exampleProblem = "Find all prime numbers p such that p divides 2^p + 1";
  console.log(`\nProblem: "${exampleProblem}"`);
  console.log('Suggested topics:', suggestTopics(exampleProblem));
  console.log('Estimated difficulty:', estimateDifficulty(15, 'individual', exampleProblem));
}

// Export functions for use in other scripts
module.exports = {
  suggestTopics,
  estimateDifficulty
};

// Run if called directly
if (require.main === module) {
  main();
}