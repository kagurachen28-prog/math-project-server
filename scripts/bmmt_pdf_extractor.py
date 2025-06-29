#!/usr/bin/env python3
"""
BMMT PDF提取和转换工具
"""

import os
import json
import re
import uuid
from pathlib import Path

try:
    import pdfplumber
except ImportError:
    print("请先安装pdfplumber: pip3 install pdfplumber")
    exit(1)

# 配置
BMMT_DIR = "/Users/touchskyer/Documents/果果学习/Math/竞赛/BmMT"
OUTPUT_DIR = "bmmt-extracted"
COMPETITION_ID = 12

def extract_pdf_text(pdf_path):
    """使用pdfplumber提取PDF文本"""
    try:
        with pdfplumber.open(pdf_path) as pdf:
            text = ''
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + '\n\n'
        return text
    except Exception as e:
        print(f"提取PDF失败 {pdf_path}: {e}")
        return None

def clean_text(text):
    """清理文本"""
    # 移除多余空格
    text = re.sub(r'\s+', ' ', text)
    # 移除页码等
    text = re.sub(r'Page \d+', '', text)
    text = re.sub(r'BMMT \d{4}', '', text)
    return text.strip()

def convert_to_latex(text):
    """转换文本为LaTeX格式"""
    # 基本数学符号
    text = re.sub(r'(\d+)/(\d+)', r'$\\frac{\1}{\2}$', text)
    text = re.sub(r'\^(\d+)', r'^{\1}', text)
    text = re.sub(r'_(\d+)', r'_{\1}', text)
    text = re.sub(r'sqrt\(([^)]+)\)', r'$\\sqrt{\1}$', text)
    
    # 不等号
    text = text.replace('>=', r'$\geq$')
    text = text.replace('<=', r'$\leq$')
    text = text.replace('!=', r'$\neq$')
    
    return text

def parse_individual_problems(text):
    """解析Individual类型题目"""
    problems = []
    
    # Individual题目通常是 1. 2. 3. 格式
    lines = text.split('\n')
    current_problem = None
    current_text = []
    
    for line in lines:
        # 检查是否是新题目开始
        match = re.match(r'^(\d+)\.\s+(.+)', line)
        if match:
            # 保存前一道题
            if current_problem:
                problems.append({
                    'number': current_problem,
                    'text': ' '.join(current_text)
                })
            # 开始新题目
            current_problem = int(match.group(1))
            current_text = [match.group(2)]
        elif current_problem and line.strip():
            # 继续当前题目
            current_text.append(line.strip())
    
    # 保存最后一道题
    if current_problem:
        problems.append({
            'number': current_problem,
            'text': ' '.join(current_text)
        })
    
    return problems

def parse_team_problems(text):
    """解析Team类型题目"""
    problems = []
    
    # Team题目通常是 Problem 1, Problem 2 格式
    pattern = r'Problem\s+(\d+)\.?\s*\n((?:(?!Problem\s+\d+)[\s\S])*)'
    matches = re.findall(pattern, text)
    
    for match in matches:
        prob_num = int(match[0])
        prob_text = clean_text(match[1])
        if len(prob_text) > 20:
            problems.append({
                'number': prob_num,
                'text': prob_text
            })
    
    return problems

def parse_answers(text):
    """解析答案"""
    answers = {}
    
    # 尝试多种格式
    lines = text.split('\n')
    for line in lines:
        # 格式1: 1. A
        match = re.match(r'^(\d+)\.\s*([A-E]|\d+|[\d/\-]+)', line)
        if match:
            answers[int(match.group(1))] = match.group(2)
            continue
        
        # 格式2: Problem 1: 42
        match = re.match(r'Problem\s+(\d+):\s*(.+)', line)
        if match:
            answers[int(match.group(1))] = match.group(2).strip()
    
    return answers

def infer_topics(text):
    """推断题目主题"""
    topics = []
    text_lower = text.lower()
    
    topic_keywords = {
        'algebra': ['equation', 'polynomial', 'function', 'solve', 'factor', 'variable'],
        'geometry': ['triangle', 'circle', 'angle', 'area', 'perimeter', 'polygon', 'point', 'line'],
        'number_theory': ['divisible', 'prime', 'factor', 'gcd', 'lcm', 'modulo', 'integer', 'digit'],
        'combinatorics': ['count', 'arrange', 'choose', 'permutation', 'combination', 'ways', 'probability'],
        'sequences_series': ['sequence', 'series', 'sum', 'pattern', 'term']
    }
    
    for topic, keywords in topic_keywords.items():
        if any(keyword in text_lower for keyword in keywords):
            topics.append(topic)
    
    return topics if topics else ['algebra']

def generate_problem_json(problem, year, round_type, answer=None):
    """生成单个题目的JSON"""
    problem_id = str(uuid.uuid4())
    
    # 估算难度
    difficulty = 3  # 默认中等
    if round_type == 'Team':
        difficulty = 4
    elif round_type == 'Speed':
        difficulty = 2
    
    if problem['number'] > 15:
        difficulty = min(5, difficulty + 1)
    
    return {
        "id": problem_id,
        "content": {
            "problem": {
                "description": convert_to_latex(problem['text']),
                "images": [],
                "type": "free_response"
            },
            "solution": {
                "answer": answer or "[需要手动填写]",
                "explanation": "",
                "steps": []
            }
        },
        "metadata": {
            "source": {
                "competition": "BmMT",
                "year": year,
                "round": round_type,
                "problem_number": problem['number'],
                "original_filename": f"BMMT-{year}_{round_type}_Problem.pdf"
            },
            "difficulty_level": difficulty,
            "topics": infer_topics(problem['text']),
            "techniques": [],
            "time_estimate": 5 if round_type != 'Speed' else 2,
            "educational_value": {
                "concepts": [],
                "common_mistakes": [],
                "prerequisites": []
            }
        },
        "knowledge_tags": infer_topics(problem['text']),
        "category": "competition"
    }

def process_year(year):
    """处理一个年份的所有题目"""
    year_dir = Path(BMMT_DIR) / f"BMMT-{year}"
    if not year_dir.exists():
        print(f"未找到目录: {year_dir}")
        return None
    
    output_path = Path(OUTPUT_DIR) / str(year)
    output_path.mkdir(parents=True, exist_ok=True)
    
    print(f"\n处理 BMMT {year}...")
    
    # 收集所有文件
    pdf_files = list(year_dir.glob("*.pdf"))
    print(f"找到 {len(pdf_files)} 个PDF文件")
    
    all_problems = {}
    exam_id = str(uuid.uuid4())
    
    # 处理Individual题目
    individual_files = [f for f in pdf_files if 'individual' in f.name.lower() and 'problem' in f.name.lower()]
    if individual_files:
        print("\n处理Individual题目...")
        for pdf_file in individual_files:
            text = extract_pdf_text(pdf_file)
            if text:
                problems = parse_individual_problems(text)
                print(f"找到 {len(problems)} 道Individual题目")
                
                # 查找答案文件
                answer_file = None
                for f in pdf_files:
                    if 'individual' in f.name.lower() and ('answer' in f.name.lower() or 'solution' in f.name.lower()):
                        answer_file = f
                        break
                
                answers = {}
                if answer_file:
                    answer_text = extract_pdf_text(answer_file)
                    if answer_text:
                        answers = parse_answers(answer_text)
                
                # 生成JSON
                problem_jsons = []
                for prob in problems:
                    prob_json = generate_problem_json(
                        prob, year, 'Individual', 
                        answers.get(prob['number'])
                    )
                    problem_jsons.append(prob_json)
                
                all_problems['individual'] = problem_jsons
    
    # 处理Team题目
    team_files = [f for f in pdf_files if 'team' in f.name.lower() and 'problem' in f.name.lower()]
    if team_files:
        print("\n处理Team题目...")
        for pdf_file in team_files:
            text = extract_pdf_text(pdf_file)
            if text:
                problems = parse_team_problems(text)
                print(f"找到 {len(problems)} 道Team题目")
                
                # 生成JSON
                problem_jsons = []
                for prob in problems:
                    prob_json = generate_problem_json(prob, year, 'Team')
                    problem_jsons.append(prob_json)
                
                all_problems['team'] = problem_jsons
    
    # 生成完整的考试JSON
    exam_json = {
        "exam": {
            "id": exam_id,
            "competition_id": COMPETITION_ID,
            "year": year,
            "paper_type": "Final",
            "duration_minutes": 180,
            "metadata": {
                "total_problems": sum(len(probs) for probs in all_problems.values()),
                "rounds": list(all_problems.keys()),
                "scoring_rules": "Standard BMMT scoring"
            }
        },
        "exam_details": [
            {
                "exam_id": exam_id,
                "exam_type": "official",
                "language": "en",
                "title": f"BMMT {year}",
                "description": f"Berkeley Math Tournament {year}"
            },
            {
                "exam_id": exam_id,
                "exam_type": "official",
                "language": "zh",
                "title": f"伯克利数学竞赛 {year}",
                "description": f"伯克利数学锦标赛 {year} 年度赛"
            }
        ],
        "problems": all_problems
    }
    
    # 保存JSON文件
    output_file = output_path / f"bmmt-{year}-complete.json"
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(exam_json, f, ensure_ascii=False, indent=2)
    
    print(f"已保存到: {output_file}")
    
    # 也保存一个简化版本，只包含题目
    problems_only = []
    for round_problems in all_problems.values():
        problems_only.extend(round_problems)
    
    problems_file = output_path / f"bmmt-{year}-problems-only.json"
    with open(problems_file, 'w', encoding='utf-8') as f:
        json.dump(problems_only, f, ensure_ascii=False, indent=2)
    
    return exam_json

def main():
    """主函数"""
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    
    years = [2024, 2023, 2022, 2021]
    
    for year in years:
        try:
            process_year(year)
        except Exception as e:
            print(f"\n处理 {year} 时出错: {e}")
            import traceback
            traceback.print_exc()
    
    print(f"\n所有文件已保存到: {OUTPUT_DIR}/")
    print("请检查并手动调整：")
    print("1. 数学公式的LaTeX格式")
    print("2. 答案的准确性")
    print("3. 包含图片的题目")

if __name__ == "__main__":
    main()