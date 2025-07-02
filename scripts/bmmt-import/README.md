# BMMT (Berkeley Math Tournament) Import Guide

## Overview
This guide helps you import BMMT problems from PDF files into the math competition database.

## Directory Structure
```
bmmt-import/
├── README.md (this file)
├── import-bmmt.js (main import script)
├── sample-problem.json (example of a filled problem)
└── [year]/
    ├── exam-[year].json (exam metadata)
    ├── individual-problems.json (20 problems)
    ├── team-problems.json (10 problems)
    ├── speed-problems.json (10 problems)
    └── puzzle-problems.json (10 problems)
```

## Step-by-Step Import Process

### 1. Prepare the PDFs
Open the following PDFs for each year:
- `BMMT-[YEAR]_Individual_Problem.pdf`
- `BMMT-[YEAR]_Individual_Solution.pdf`
- `BMMT-[YEAR]_Team_Problem.pdf`
- `BMMT-[YEAR]_Team_Solution.pdf`
- (and other rounds as needed)

### 2. Fill in the Problem Templates

For each problem in the JSON templates:

#### A. Problem Description
Copy the problem text exactly as it appears in the PDF. Use LaTeX notation:
- Use `$...$` for inline math
- Use `$$...$$` for display math
- Common LaTeX commands:
  - Fractions: `\frac{a}{b}`
  - Square root: `\sqrt{x}`
  - Exponents: `x^2`
  - Subscripts: `a_n`
  - Greek letters: `\alpha`, `\beta`, `\pi`

Example:
```json
"description": "Find all real solutions to the equation $x^2 + 3x - 4 = 0$."
```

#### B. Problem Type
- `"multiple_choice"` - for problems with options A, B, C, D, E
- `"free_response"` - for problems requiring numerical or algebraic answers

#### C. Answer
- For multiple choice: `"A"`, `"B"`, `"C"`, `"D"`, or `"E"`
- For free response: the exact answer (e.g., `"42"`, `"\\frac{3}{4}"`, `"x = 2"`)

#### D. Solution Explanation
Copy the solution from the solution PDF, formatting with LaTeX as needed.

#### E. Metadata Fields

**difficulty_level** (1-5 scale):
- 1: Very Easy (basic arithmetic)
- 2: Easy (simple algebra)
- 3: Medium (standard competition level)
- 4: Hard (challenging competition problems)
- 5: Very Hard (olympiad level)

**topics** (common values):
- `"algebra"` - equations, polynomials, functions
- `"geometry"` - triangles, circles, areas
- `"number_theory"` - divisibility, primes, modular arithmetic
- `"combinatorics"` - counting, probability
- `"trigonometry"` - trig functions, identities
- `"calculus"` - derivatives, integrals (rare in BMMT)
- `"sequences_series"` - patterns, sums

**techniques** (problem-solving methods):
- `"algebraic_manipulation"`
- `"substitution"`
- `"factoring"`
- `"coordinate_geometry"`
- `"casework"`
- `"induction"`
- `"pigeonhole_principle"`
- `"generating_functions"`

**knowledge_tags** (specific concepts):
- `"quadratic_equations"`
- `"pythagorean_theorem"`
- `"binomial_theorem"`
- `"modular_arithmetic"`
- `"similar_triangles"`
- `"circle_theorems"`
- `"permutations_combinations"`

### 3. Example Problem Entry

Here's a complete example:

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "content": {
    "problem": {
      "description": "A circle has center $(3, 4)$ and passes through the origin. What is the radius of the circle?",
      "images": [],
      "type": "free_response"
    },
    "solution": {
      "answer": "5",
      "explanation": "The radius is the distance from the center $(3, 4)$ to the origin $(0, 0)$. Using the distance formula: $r = \\sqrt{(3-0)^2 + (4-0)^2} = \\sqrt{9 + 16} = \\sqrt{25} = 5$.",
      "steps": [
        { "description": "Identify the center $(3, 4)$ and a point on the circle $(0, 0)$" },
        { "description": "Apply the distance formula: $d = \\sqrt{(x_2-x_1)^2 + (y_2-y_1)^2}$" },
        { "description": "Calculate: $r = \\sqrt{3^2 + 4^2} = \\sqrt{9 + 16} = \\sqrt{25} = 5$" }
      ]
    }
  },
  "metadata": {
    "source": {
      "competition": "BmMT",
      "year": 2024,
      "round": "Individual",
      "problem_number": 5,
      "original_filename": "BMMT-2024_Individual_Problem.pdf"
    },
    "difficulty_level": 2,
    "topics": ["geometry", "coordinate_geometry"],
    "techniques": ["distance_formula"],
    "time_estimate": 3,
    "educational_value": {
      "concepts": ["circle equations", "distance formula", "coordinate geometry"],
      "common_mistakes": ["forgetting to take square root", "arithmetic errors"],
      "prerequisites": ["coordinate plane", "pythagorean theorem"]
    }
  },
  "knowledge_tags": ["circles", "distance_formula", "coordinate_geometry"],
  "category": "competition"
}
```

### 4. Import the Data

After filling in all templates for a year:

```bash
cd /Users/touchskyer/Code/Jingxia/math-project/math-project-server/scripts
node bmmt-import/import-bmmt.js
```

## Tips for Efficient Data Entry

1. **Use a JSON validator** to check your syntax
2. **Copy similar problems** as templates to save time
3. **Batch similar problem types** (e.g., all geometry problems together)
4. **Use find-replace** for common patterns
5. **Test with one year first** before doing all years

## Common LaTeX Patterns in BMMT

- Sets: `\\{1, 2, 3\\}` or `\\{x \\mid x > 0\\}`
- Binomial coefficients: `\\binom{n}{k}`
- Floor/ceiling: `\\lfloor x \\rfloor`, `\\lceil x \\rceil`
- Absolute value: `|x|` or `\\lvert x \\rvert`
- Angles: `\\angle ABC`
- Congruence: `\\equiv`, `\\pmod{n}`
- Sum/product: `\\sum_{i=1}^{n}`, `\\prod_{i=1}^{n}`

## Quality Checklist

Before importing, verify:
- [ ] All LaTeX renders correctly
- [ ] Answers match the solution PDF
- [ ] Difficulty levels are appropriate
- [ ] Topics and tags are accurate
- [ ] No typos in problem descriptions
- [ ] Images are referenced if diagrams exist

## Need Help?

If you encounter issues:
1. Check the `sample-problem.json` for reference
2. Validate JSON syntax at jsonlint.com
3. Test LaTeX at katex.org
4. Review similar problems already in the database