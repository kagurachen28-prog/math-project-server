import sqlite3
import json
import requests
from typing import Optional, Dict

def get_db_connection():
    return sqlite3.connect('knowledge.db')

def get_ai_translation(text: str, context: str = "") -> str:
    """Get Chinese translation from AI model"""
    url = "http://192.168.110.180:11434/v1/chat/completions"
    
    system_content = "You are a professional translator specializing in translating mathematical concepts from English to Chinese."
    if context:
        system_content += " " + context
    
    payload = {
        "model": "deepseek-v3",
        "messages": [
            {
                "role": "system",
                "content": system_content
            },
            {
                "role": "user", 
                "content": f"Translate this mathematical concept to Chinese: {text}"
            }
        ]
    }
    
    try:
        response = requests.post(url, json=payload)
        response.raise_for_status()
        result = response.json()
        return result['choices'][0]['message']['content'].strip()
    except Exception as e:
        print(f"Error getting translation for '{text}': {str(e)}")
        return None

def get_ai_content_generation(title: str, content_type: str) -> str:
    """Generate content using AI model"""
    url = "http://192.168.110.180:11434/v1/chat/completions"
    
    instructions = {
        "detailed_description": "Generate a detailed mathematical description for this concept, explaining its key points, applications, and important properties.",
        "examples": """Generate 3 practice problems with solutions in this JSON format:
[
    {
        "options": {
            "A": "answer1",
            "B": "answer2",
            "C": "answer3",
            "D": "answer4",
            "E": "answer5"
        },
        "question": "problem text",
        "solution": "detailed solution with LaTeX math formatting"
    }
]"""
    }

    payload = {
        "model": "deepseek-v3",
        "messages": [
            {
                "role": "system",
                "content": f"You are a mathematics education expert. {instructions[content_type]}"
            },
            {
                "role": "user",
                "content": f"Generate content for the mathematical concept: {title}"
            }
        ]
    }
    
    try:
        response = requests.post(url, json=payload)
        response.raise_for_status()
        result = response.json()
        content = result['choices'][0]['message']['content'].strip()
        
        if content_type == "examples":
            # Validate JSON format
            try:
                # Try to extract JSON if the response contains markdown code blocks
                if "```json" in content or "```" in content:
                    import re
                    json_match = re.search(r'```(?:json)?\s*([\s\S]*?)\s*```', content)
                    if json_match:
                        content = json_match.group(1).strip()
                
                examples = json.loads(content)
                if not isinstance(examples, list):
                    raise ValueError("Examples must be a list")
                if len(examples) == 0:
                    raise ValueError("Examples list cannot be empty")
                
                # Ensure each example has required fields
                for example in examples:
                    if not isinstance(example, dict):
                        raise ValueError("Each example must be an object")
                    if "question" not in example:
                        raise ValueError("Each example must have a question")
                    if "options" not in example or not isinstance(example["options"], dict):
                        raise ValueError("Each example must have valid options object")
                    if "solution" not in example:
                        raise ValueError("Each example must have a solution")
                
                # If we got here, the JSON is valid
                return json.dumps(examples, ensure_ascii=False, indent=2)
            except Exception as e:
                print(f"Error: Generated examples were not in valid JSON format: {str(e)}")
                print(f"Invalid content: {content[:200]}...")
                
                # Generate a fallback example with the correct structure
                fallback_examples = [
                    {
                        "options": {
                            "A": "First option",
                            "B": "Second option",
                            "C": "Third option",
                            "D": "Fourth option"
                        },
                        "question": f"Problem related to {title}",
                        "solution": f"Solution explanation for {title}"
                    }
                ]
                return json.dumps(fallback_examples, ensure_ascii=False, indent=2)
        return content
    except Exception as e:
        print(f"Error generating {content_type} for '{title}': {str(e)}")
        if content_type == "examples":
            # Return valid empty JSON array as fallback
            return "[]"
        return None

def update_database(knowledge_point_id: int, title: str, description: str = None, detailed_description: str = None, examples: str = None):
    """Insert or update Chinese translation in database"""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Validate examples is valid JSON before saving to database
    if examples:
        try:
            json.loads(examples)
        except json.JSONDecodeError:
            print(f"Warning: Invalid JSON examples for knowledge point ID {knowledge_point_id}")
            examples = "[]"  # Use empty array as fallback
    
    # Check if Chinese translation already exists
    cursor.execute("""
        SELECT id FROM knowledge_points_i18n 
        WHERE knowledge_point_id = ? AND lang_code = 'cn'
    """, (knowledge_point_id,))
    
    if cursor.fetchone():
        # Update existing translation
        cursor.execute("""
            UPDATE knowledge_points_i18n 
            SET title = ?,
                description = ?,
                detailed_description = ?,
                examples = ?
            WHERE knowledge_point_id = ? AND lang_code = 'cn'
        """, (title, description, detailed_description, examples, knowledge_point_id))
    else:
        # Insert new translation
        cursor.execute("""
            INSERT INTO knowledge_points_i18n 
            (knowledge_point_id, lang_code, title, description, detailed_description, examples)
            VALUES (?, 'cn', ?, ?, ?, ?)
        """, (knowledge_point_id, title, description, detailed_description, examples))
    
    conn.commit()
    conn.close()

def process_knowledge_point(knowledge_point_id: int, en_title: str, en_desc: str, en_detailed: str, en_examples: str, cn_title: str = None, cn_desc: str = None, cn_detailed: str = None, cn_examples: str = None):
    """Process a single knowledge point for translation/update"""
    print(f"\nProcessing knowledge point ID: {knowledge_point_id}")
    print(f"English title: {en_title}")
    
    # Always generate a new concise title translation
    new_cn_title = get_ai_translation(en_title, 
        "Make the translation concise and similar in length to the English title.")
    if not new_cn_title:
        print("Failed to generate title translation")
        return
    print(f"Generated Chinese title: {new_cn_title}")
    
    # Translate or keep existing description
    new_cn_desc = get_ai_translation(en_desc) if en_desc else None
    if new_cn_desc:
        print(f"Generated Chinese description: {new_cn_desc}")
    
    # Generate detailed description if it doesn't exist
    if not en_detailed:
        print("Generating detailed description...")
        en_detailed = get_ai_content_generation(en_title, "detailed_description")
    new_cn_detailed = get_ai_translation(en_detailed) if en_detailed else None
    if new_cn_detailed:
        print(f"Generated Chinese detailed description: {new_cn_detailed[:100]}...")
    
    # Generate examples if they don't exist
    new_cn_examples = None
    if not en_examples and not cn_examples:
        print("Generating examples...")
        new_cn_examples = get_ai_content_generation(en_title, "examples")
        print(f"Generated examples: {new_cn_examples[:100]}...")
    else:
        # If examples exist, ensure they're valid JSON
        try:
            if en_examples:
                # Try to parse English examples
                json_examples = json.loads(en_examples)
                # Now translate them
                new_cn_examples = get_ai_translation(en_examples)
                # Verify translated examples are valid JSON
                try:
                    json.loads(new_cn_examples)
                    print("Processed Chinese examples (JSON)")
                except json.JSONDecodeError as e:
                    print(f"Warning: Translated examples are not valid JSON: {str(e)}")
                    # Convert the translated text back to valid JSON by keeping structure but replacing content
                    translated_examples = []
                    for example in json_examples:
                        translated_example = {
                            "question": get_ai_translation(example.get("question", "")),
                            "solution": get_ai_translation(example.get("solution", "")),
                            "options": {}
                        }
                        # Translate each option
                        for key, value in example.get("options", {}).items():
                            translated_example["options"][key] = get_ai_translation(value)
                        translated_examples.append(translated_example)
                    new_cn_examples = json.dumps(translated_examples, ensure_ascii=False, indent=2)
            elif cn_examples:
                # Verify existing Chinese examples are valid JSON
                try:
                    json.loads(cn_examples)
                    new_cn_examples = cn_examples
                    print("Using existing Chinese examples (valid JSON)")
                except json.JSONDecodeError:
                    print("Warning: Existing Chinese examples are not valid JSON")
                    new_cn_examples = "[]"
        except json.JSONDecodeError:
            print("Warning: English examples are not valid JSON")
            # Generate new examples instead
            new_cn_examples = get_ai_content_generation(en_title, "examples")
            
    update_database(
        knowledge_point_id=knowledge_point_id,
        title=new_cn_title,
        description=new_cn_desc,
        detailed_description=new_cn_detailed,
        examples=new_cn_examples
    )
    print("Database updated successfully")

def main():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Get all English entries and their corresponding Chinese translations (if they exist)
    cursor.execute("""
        SELECT 
            e.knowledge_point_id,
            e.title as en_title,
            e.description as en_desc,
            e.detailed_description as en_detailed,
            e.examples as en_examples,
            c.title as cn_title,
            c.description as cn_desc,
            c.detailed_description as cn_detailed,
            c.examples as cn_examples
        FROM knowledge_points_i18n e
        LEFT JOIN knowledge_points_i18n c 
        ON e.knowledge_point_id = c.knowledge_point_id 
        AND c.lang_code = 'cn'
        WHERE e.lang_code = 'en'
    """)
    
    knowledge_points = cursor.fetchall()
    print(f"Found {len(knowledge_points)} knowledge points to process")
    
    for row in knowledge_points:
        process_knowledge_point(*row)

if __name__ == "__main__":
    main()
