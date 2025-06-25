const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, '../knowledge.db'));

// Initial formula data for each category
const formulas = [
  // Algebra formulas
  {
    category_key: 'algebra',
    formula_name: 'Quadratic Formula',
    formula_latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
    formula_plain: 'x = (-b ± √(b² - 4ac)) / 2a',
    description: 'Solves quadratic equations of the form ax² + bx + c = 0',
    examples: JSON.stringify([
      { equation: 'x² + 5x + 6 = 0', solution: 'x = -2 or x = -3' }
    ]),
    difficulty_level: 3,
    related_knowledge_points: JSON.stringify(['quadratic_equations', 'solving_equations'])
  },
  {
    category_key: 'algebra',
    formula_name: 'Difference of Squares',
    formula_latex: 'a^2 - b^2 = (a + b)(a - b)',
    formula_plain: 'a² - b² = (a + b)(a - b)',
    description: 'Factoring pattern for the difference of two squares',
    examples: JSON.stringify([
      { expression: 'x² - 9', factored: '(x + 3)(x - 3)' }
    ]),
    difficulty_level: 2,
    related_knowledge_points: JSON.stringify(['factoring', 'polynomials'])
  },
  {
    category_key: 'algebra',
    formula_name: 'Sum of Arithmetic Series',
    formula_latex: 'S_n = \\frac{n(a_1 + a_n)}{2}',
    formula_plain: 'Sₙ = n(a₁ + aₙ)/2',
    description: 'Sum of n terms in an arithmetic sequence',
    examples: JSON.stringify([
      { series: '2 + 4 + 6 + ... + 20', sum: '110' }
    ]),
    difficulty_level: 3,
    related_knowledge_points: JSON.stringify(['sequences', 'series'])
  },
  
  // Geometry formulas
  {
    category_key: 'geometry',
    formula_name: 'Pythagorean Theorem',
    formula_latex: 'a^2 + b^2 = c^2',
    formula_plain: 'a² + b² = c²',
    description: 'Relates the sides of a right triangle',
    examples: JSON.stringify([
      { sides: '3, 4', hypotenuse: '5' }
    ]),
    difficulty_level: 2,
    related_knowledge_points: JSON.stringify(['right_triangles', 'triangles'])
  },
  {
    category_key: 'geometry',
    formula_name: 'Area of Circle',
    formula_latex: 'A = \\pi r^2',
    formula_plain: 'A = πr²',
    description: 'Calculates the area of a circle given its radius',
    examples: JSON.stringify([
      { radius: '5', area: '25π ≈ 78.54' }
    ]),
    difficulty_level: 1,
    related_knowledge_points: JSON.stringify(['circles', 'area'])
  },
  {
    category_key: 'geometry',
    formula_name: 'Distance Formula',
    formula_latex: 'd = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}',
    formula_plain: 'd = √((x₂ - x₁)² + (y₂ - y₁)²)',
    description: 'Distance between two points in a coordinate plane',
    examples: JSON.stringify([
      { points: '(1, 2) and (4, 6)', distance: '5' }
    ]),
    difficulty_level: 3,
    related_knowledge_points: JSON.stringify(['coordinate_geometry', 'distance'])
  },
  
  // Number Theory formulas
  {
    category_key: 'numbers',
    formula_name: 'GCD using Euclidean Algorithm',
    formula_latex: '\\gcd(a, b) = \\gcd(b, a \\bmod b)',
    formula_plain: 'gcd(a, b) = gcd(b, a mod b)',
    description: 'Recursive algorithm to find the greatest common divisor',
    examples: JSON.stringify([
      { numbers: '48, 18', gcd: '6' }
    ]),
    difficulty_level: 4,
    related_knowledge_points: JSON.stringify(['divisibility', 'gcd_lcm'])
  },
  {
    category_key: 'numbers',
    formula_name: 'Sum of First n Natural Numbers',
    formula_latex: 'S = \\frac{n(n + 1)}{2}',
    formula_plain: 'S = n(n + 1)/2',
    description: 'Sum of integers from 1 to n',
    examples: JSON.stringify([
      { n: '10', sum: '55' }
    ]),
    difficulty_level: 2,
    related_knowledge_points: JSON.stringify(['sequences', 'summation'])
  },
  
  // Counting and Probability formulas
  {
    category_key: 'counting_and_probability',
    formula_name: 'Permutation Formula',
    formula_latex: 'P(n, r) = \\frac{n!}{(n-r)!}',
    formula_plain: 'P(n, r) = n!/(n-r)!',
    description: 'Number of ways to arrange r items from n items',
    examples: JSON.stringify([
      { n: '5', r: '3', result: '60' }
    ]),
    difficulty_level: 3,
    related_knowledge_points: JSON.stringify(['permutations', 'counting'])
  },
  {
    category_key: 'counting_and_probability',
    formula_name: 'Combination Formula',
    formula_latex: 'C(n, r) = \\binom{n}{r} = \\frac{n!}{r!(n-r)!}',
    formula_plain: 'C(n, r) = n!/(r!(n-r)!)',
    description: 'Number of ways to choose r items from n items',
    examples: JSON.stringify([
      { n: '5', r: '3', result: '10' }
    ]),
    difficulty_level: 3,
    related_knowledge_points: JSON.stringify(['combinations', 'counting'])
  },
  {
    category_key: 'counting_and_probability',
    formula_name: 'Probability of Independent Events',
    formula_latex: 'P(A \\text{ and } B) = P(A) \\times P(B)',
    formula_plain: 'P(A and B) = P(A) × P(B)',
    description: 'Probability of two independent events both occurring',
    examples: JSON.stringify([
      { eventA: '1/2', eventB: '1/3', result: '1/6' }
    ]),
    difficulty_level: 2,
    related_knowledge_points: JSON.stringify(['probability', 'independent_events'])
  }
];

// Insert formulas
const insertFormula = db.prepare(`
  INSERT INTO category_formulas (
    category_key, formula_name, formula_latex, formula_plain, 
    description, examples, difficulty_level, related_knowledge_points
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

// Clear existing formulas
db.exec('DELETE FROM category_formulas');

// Insert new formulas
const insertMany = db.transaction((formulas) => {
  for (const formula of formulas) {
    insertFormula.run(
      formula.category_key,
      formula.formula_name,
      formula.formula_latex,
      formula.formula_plain,
      formula.description,
      formula.examples,
      formula.difficulty_level,
      formula.related_knowledge_points
    );
  }
});

try {
  insertMany(formulas);
  console.log(`Successfully inserted ${formulas.length} formulas`);
  
  // Show count by category
  const categoryCounts = db.prepare(`
    SELECT category_key, COUNT(*) as count 
    FROM category_formulas 
    GROUP BY category_key
  `).all();
  
  console.log('\nFormulas by category:');
  categoryCounts.forEach(row => {
    console.log(`  ${row.category_key}: ${row.count} formulas`);
  });
} catch (err) {
  console.error('Error inserting formulas:', err);
}

db.close();