#!/usr/bin/env python3
"""
BMMT PDF提取工具
"""

import os
import sys
import json
import re
import uuid
from pathlib import Path

try:
    import PyPDF2
except ImportError:
    print("Installing PyPDF2...")
    os.system("pip3 install PyPDF2")
    import PyPDF2

try:
    import pdfplumber
except ImportError:
    print("Installing pdfplumber...")
    os.system("pip3 install pdfplumber")
    import pdfplumber

def extract_text_pypdf2(pdf_path):
    """使用PyPDF2提取文本"""
    try:
        with open(pdf_path, 'rb') as file:
            reader = PyPDF2.PdfReader(file)
            text = ''
            for page in reader.pages:
                text += page.extract_text() + '\n'
        return text
    except Exception as e:
        print(f"PyPDF2 error: {e}")
        return None

def extract_text_pdfplumber(pdf_path):
    """使用pdfplumber提取文本（更准确）"""
    try:
        with pdfplumber.open(pdf_path) as pdf:
            text = ''
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + '\n'
        return text
    except Exception as e:
        print(f"pdfplumber error: {e}")
        return None

def extract_pdf_text(pdf_path):
    """尝试多种方法提取PDF文本"""
    # 首先尝试pdfplumber（更准确）
    text = extract_text_pdfplumber(pdf_path)
    if text and len(text) > 100:
        return text
    
    # 如果失败，尝试PyPDF2
    text = extract_text_pypdf2(pdf_path)
    return text

def parse_problems(text, problem_type):
    """解析题目"""
    problems = []
    
    # 尝试不同的模式匹配题目
    patterns = [
        # Pattern 1: "1. " format
        r'(\d+)\.\s*([^]*?)(?=\d+\.|$)',
        # Pattern 2: "Problem 1" format
        r'Problem\s+(\d+)[:\.]?\s*([^]*?)(?=Problem\s+\d+|$)',
        # Pattern 3: Just numbered paragraphs
        r'^\s*(\d+)\s+([^]*?)(?=^\s*\d+\s+|$)'
    ]
    
    for pattern in patterns:
        matches = list(re.finditer(pattern, text, re.MULTILINE | re.IGNORECASE))
        if matches:
            for match in matches:
                problem_num = int(match.group(1))
                problem_text = match.group(2).strip()
                
                # 清理文本
                problem_text = re.sub(r'\s+', ' ', problem_text)
                problem_text = problem_text.strip()
                
                if len(problem_text) > 20:  # 过滤太短的
                    problems.append({
                        'number': problem_num,
                        'text': problem_text
                    })
            break
    
    return problems

def parse_answers(text):
    """解析答案"""
    answers = {}
    
    # 多种答案格式
    patterns = [
        r'(\d+)\.\s*([A-E]|\d+|[\d/\-]+)',
        r'Problem\s+(\d+):\s*([A-E]|\d+|[\d/\-]+)',
        r'Answer\s+(\d+):\s*([^\n]+)',
        r'(\d+)\)\s*([A-E]|\d+|[\d/\-]+)'
    ]
    
    for pattern in patterns:
        matches = re.finditer(pattern, text, re.IGNORECASE)
        for match in matches:
            prob_num = int(match.group(1))
            answer = match.group(2).strip()
            answers[prob_num] = answer
    
    return answers

def convert_to_latex(text):
    """转换文本为LaTeX格式"""
    # 基本转换
    text = re.sub(r'(\d+)/(\d+)', r'\\frac{\1}{\2}', text)  # 分数
    text = re.sub(r'\^(\d+)', r'^{\1}', text)  # 上标
    text = re.sub(r'_(\d+)', r'_{\1}', text)  # 下标
    text = re.sub(r'sqrt\(([^)]+)\)', r'\\sqrt{\1}', text)  # 平方根
    text = re.sub(r'>=', r'\\geq', text)
    text = re.sub(r'<=', r'\\leq', text)
    text = re.sub(r'!=', r'\\neq', text)
    
    return text

def process_year(year):
    """处理一个年份的所有文件"""
    bmmt_dir = f"/Users/touchskyer/Documents/果果学习/Math/竞赛/BmMT/BMMT-{year}"
    output_dir = f"bmmt-extracted/{year}"
    os.makedirs(output_dir, exist_ok=True)
    
    all_problems = {}
    
    # 查找所有PDF文件
    pdf_files = list(Path(bmmt_dir).glob("*.pdf"))
    print(f"\n找到 {len(pdf_files)} 个PDF文件在 {year}")
    
    # 分类文件
    problem_files = {}
    answer_files = {}
    solution_files = {}
    
    for pdf_file in pdf_files:
        filename = pdf_file.name.lower()
        if 'problem' in filename:
            # 确定类型
            if 'individual' in filename:
                problem_files['Individual'] = pdf_file
            elif 'team' in filename:
                problem_files['Team'] = pdf_file
            elif 'puzzle' in filename:
                problem_files['Puzzle'] = pdf_file
            elif 'relay' in filename:
                problem_files['Relay'] = pdf_file
        elif 'answer' in filename or 'anwer' in filename:  # 注意拼写错误
            if 'individual' in filename:
                answer_files['Individual'] = pdf_file
            elif 'team' in filename:
                answer_files['Team'] = pdf_file
        elif 'solution' in filename:
            if 'individual' in filename:
                solution_files['Individual'] = pdf_file
            elif 'team' in filename:
                solution_files['Team'] = pdf_file
    
    # 处理每种类型
    for prob_type, prob_file in problem_files.items():
        print(f"\n处理 {prob_type} 题目...")
        
        # 提取题目文本
        prob_text = extract_pdf_text(prob_file)
        if not prob_text:
            print(f"无法提取 {prob_file}")
            continue
        
        # 解析题目
        problems = parse_problems(prob_text, prob_type)
        print(f"找到 {len(problems)} 道题")
        
        # 获取答案
        answers = {}
        if prob_type in answer_files:
            answer_text = extract_pdf_text(answer_files[prob_type])
            if answer_text:
                answers = parse_answers(answer_text)
        
        # 转换为JSON格式
        problem_jsons = []
        for prob in problems:
            prob_json = {
                "id": str(uuid.uuid4()),
                "content": {
                    "problem": {
                        "description": convert_to_latex(prob['text']),
                        "images": [],
                        "type": "free_response"
                    },
                    "solution": {
                        "answer": answers.get(prob['number'], "[需要手动填写]"),
                        "explanation": "",
                        "steps": []
                    }
                },
                "metadata": {
                    "source": {
                        "competition": "BmMT",
                        "year": year,
                        "round": prob_type,
                        "problem_number": prob['number']
                    },
                    "difficulty_level": 3,
                    "topics": ["algebra"],
                    "techniques": [],
                    "time_estimate": 5
                },
                "knowledge_tags": ["competition_math"],
                "category": "competition"
            }
            problem_jsons.append(prob_json)
        
        all_problems[prob_type.lower()] = problem_jsons
    
    # 保存结果
    output_file = f"{output_dir}/bmmt-{year}-problems.json"
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(all_problems, f, ensure_ascii=False, indent=2)
    
    print(f"\n已保存到: {output_file}")
    return all_problems

def main():
    """主函数"""
    years = [2024, 2023, 2022, 2021]
    
    for year in years:
        try:
            print(f"\n{'='*50}")
            print(f"处理 BMMT {year}")
            print(f"{'='*50}")
            process_year(year)
        except Exception as e:
            print(f"处理 {year} 时出错: {e}")

if __name__ == "__main__":
    main()