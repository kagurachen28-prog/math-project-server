module.exports = function fixJsonResponse(str) {
  try {
    // Remove code block markers and extract array
    str = str.replace(/```json\s+|\s+```/g, '');
    const match = str.match(/\[\s*{[\s\S]*}\s*\]/);
    if (!match) return null;
    str = match[0];

    // Step 1: Handle LaTeX expressions in options
    str = str.replace(/\\(\([^)]+\))/g, '\\\\$1');
    
    // Step 2: Fix the options formatting
    str = str.replace(/("options"\s*:\s*{[^}]+})/g, match => {
      return match
        .replace(/"([A-E])"\s*"([^"]+)"/g, '"$1": "$2"')
        .replace(/"([A-E])"\s*:\s*"([^"]*?)"\s*(?="[A-E]"|})(?!,)/g, '"$1": "$2",')
        .replace(/,\s*}/g, ' }');
    });

    // Step 3: Add commas between object properties
    str = str.replace(/}(\s*)"(question|solution|options)"/g, '},\n"$2"');
    str = str.replace(/}(\s*){/g, '},\n{');

    // Step 4: Handle LaTeX commands
    const latexCommands = [
      'boxed', 'times', 'frac', 'cdot', 'Rightarrow',
      'begin', 'end', 'sum', 'left', 'right',
      'dots', 'ldots', 'leq', 'geq', 'alpha',
      'beta', 'gamma', 'theta', 'infty'
    ];

    let result = str;
    latexCommands.forEach(cmd => {
      const pattern = new RegExp(`\\\\${cmd}(?![a-zA-Z])`, 'g');
      result = result.replace(pattern, `\\\\${cmd}`);
    });

    // Step 5: Handle special LaTeX characters
    result = result
      .replace(/\\\[/g, '\\\\[')
      .replace(/\\\]/g, '\\\\]')
      .replace(/\\\(/g, '\\\\(')
      .replace(/\\\)/g, '\\\\)')
      .replace(/\\{/g, '\\\\{')
      .replace(/\\}/g, '\\\\}')
      .replace(/\\([^\\a-zA-Z{(\[])/g, '\\\\$1');

    // Step 6: Clean up formatting
    result = result
      .replace(/\s+/g, ' ')
      .replace(/"\s*:\s*"/g, '": "')
      .replace(/"\s*:\s*{/g, '": {')
      .replace(/\[\s*{/g, '[\n  {')
      .replace(/}\s*\]/g, '}\n]')
      .replace(/\\+n/g, ' ')
      .trim();

    // Step 7: Clean up multiple backslashes
    result = result.replace(/\\{3,}/g, '\\\\');

    // Validate JSON
    JSON.parse(result);

    return result;
  } catch (error) {
    console.error('Error in fixJsonResponse:', error);
    console.error('Input:', str);
    return null;
  }
};
