# BMMT Import Summary

## What Has Been Created

I've created a comprehensive system to help you import BMMT (Berkeley Math Tournament) problems from your PDF collection into the database. Here's what's available:

### 1. **Template Files** (in each year folder)
- `individual-problems.json` - 20 problem templates
- `team-problems.json` - 10 problem templates  
- `speed-problems.json` - 10 problem templates
- `puzzle-problems.json` - 10 problem templates
- `exam-[year].json` - Exam metadata template
- `extraction-progress.json` - Progress tracking file

### 2. **Helper Tools**
- `bmmt-import-template.js` - Generates all templates
- `extraction-helper.js` - Provides topic suggestions and difficulty estimation
- `import-bmmt.js` - Final import script (run after filling templates)

### 3. **Documentation**
- `README.md` - Detailed step-by-step guide
- `conversion-checklist.md` - Checklist for conversion process
- `bmmt-examples.json` - Real examples of properly formatted problems
- `sample-problem.json` - Single problem example

## Quick Start Process

### Step 1: Choose a Year to Start
Pick one year (e.g., 2024) and open:
- `/Users/touchskyer/Documents/果果学习/Math/竞赛/BmMT/BMMT-2024/`

### Step 2: Open the Templates
Navigate to:
- `/Users/touchskyer/Code/Jingxia/math-project/math-project-server/scripts/bmmt-import/2024/`

### Step 3: Extract Problems
For each problem in the PDF:
1. Copy the problem text
2. Convert to LaTeX notation
3. Copy the answer
4. Copy the solution
5. Fill in metadata (difficulty, topics, etc.)

### Step 4: Import to Database
After filling all templates:
```bash
cd /Users/touchskyer/Code/Jingxia/math-project/math-project-server/scripts
node bmmt-import/import-bmmt.js
```

## Important Notes

### Database Structure
- Competition ID for BmMT: **12**
- Problems are stored in the `problems` table
- Exams are stored in the `exam_official` table
- Links between exams and problems in `exam_problems` table

### JSON Format Requirements
- All math must use LaTeX notation
- Use proper escaping for backslashes: `\\frac{1}{2}`
- Validate JSON before importing

### Problem Types in BMMT
1. **Individual** - 20 problems, increasing difficulty
2. **Team** - 10 harder problems for team collaboration
3. **Speed** - 10 quick problems, time pressure
4. **Puzzle** - Creative/unusual problems
5. **Other rounds** vary by year

## Example Workflow

Let's say you're importing BMMT 2024 Individual Problem #1:

1. Open `BMMT-2024_Individual_Problem.pdf`
2. Find Problem 1
3. Open `2024/individual-problems.json`
4. Find the first problem object
5. Fill in:
   ```json
   "description": "If $x + \\frac{1}{x} = 3$, find $x^2 + \\frac{1}{x^2}$.",
   ```
6. Open `BMMT-2024_Individual_Solution.pdf`
7. Find Solution 1
8. Fill in answer and explanation
9. Update metadata (difficulty: 3, topics: ["algebra"], etc.)

## Tips for Efficiency

1. **Use Find/Replace** - For common patterns like "Find the value of"
2. **Copy Similar Problems** - Many problems have similar structure
3. **Batch by Type** - Do all algebra problems together
4. **Test One First** - Import one problem to test the process

## Next Steps

1. Start with the most recent year (2024)
2. Focus on one round at a time (e.g., Individual first)
3. Use the examples in `bmmt-examples.json` as reference
4. Track progress in `extraction-progress.json`

## File Locations

- **PDFs**: `/Users/touchskyer/Documents/果果学习/Math/竞赛/BmMT/`
- **Templates**: `/Users/touchskyer/Code/Jingxia/math-project/math-project-server/scripts/bmmt-import/`
- **Database**: `/Users/touchskyer/Code/Jingxia/math-project/math-project-server/knowledge.db`

Good luck with the import process! The templates are ready for you to fill in the problem content from the PDFs.