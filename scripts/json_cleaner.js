function cleanJson(str) {
  try {
    // Extract and normalize
    let content = str.match(/```json\s*([\s\S]*?)```/)?.[1];
    if (!content) return null;
    
    content = content
      .replace(/\\/g, '\\\\')  // Handle backslashes
      .replace(/\s+/g, ' ')    // Normalize whitespace
      .replace(/"([A-E])"\s+"([^"]+)"/g, '"$1": "$2"')  // Fix key-value pairs
      .replace(/}\s*(?="|\{)/g, '}, ');  // Add commas

    return JSON.stringify(JSON.parse(content), null, 2);
  } catch (error) {
    console.error('Error:', error.message);
    return null;
  }
}

module.exports = cleanJson;
