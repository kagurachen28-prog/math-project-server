/**
 * 问题类型定义
 * 根据schema/questionSchema.json转换
 */

// 问题类型枚举
export type QuestionType = "single_choice" | "multi_choice" | "true_false" | "fill_in" | "free_response";

// 问题子类型枚举
export type QuestionSubType = "albegra" | "numbers" | "geometry" | "counting_and_probability";

// 认知水平枚举
export type CognitiveLevel = "记忆" | "理解" | "应用" | "分析" | "评价" | "创造";

// 可接受错误类型枚举
export type AcceptableErrorType = "单位缺失" | "拼写误差" | "顺序颠倒";

// 题目来源类型
export type SourceType = "真题" | "模拟题" | "AI生成";

// 选项接口
export interface Option {
  key: string;         // 选项键(A-Z)
  content: string;     // 选项内容
  correct: boolean;    // 是否正确
  visual_clue?: string; // 可选的视觉提示
}

// 填空题内容接口
export interface Blank {
  position: number;    // 空格位置
  accept: {
    value: string;     // 正确值
    aliases?: string[]; // 别名/同义词
  };
}

// 媒体内容接口
export interface Multimedia {
  images?: string[];   // 图片URI列表
  audio?: string;      // 音频URI
}

// 问题核心内容接口
export interface QuestionCore {
  question_type: {
    main: QuestionType;
    sub_type?: QuestionSubType;
  };
  stem: {
    text: string;
    multimedia?: Multimedia;
  };
  response_components?: {
    options?: Option[];
    blanks?: Blank[];
  };
}

// 评估内容接口
export interface Evaluation {
  ground_truth: {
    exact_match: string[];
    fuzzy_rules?: {
      similarity_threshold?: number;
      acceptable_errors?: AcceptableErrorType[];
    };
  };
  scoring: {
    base_score: number;
    partial_scheme?: {
      correct_bonus?: number;
      wrong_penalty?: number;
    };
  };
  solution: {
    text_analysis: string;
    interactive_simulator?: string;
  };
}

// 真题来源接口
export interface RealExamSource {
  source_type: "真题";
  origin: {
    exam: string;
    year: number;
    district_code?: string;
  };
}

// 模拟题来源接口
export interface MockExamSource {
  source_type: "模拟题";
  origin: {
    publisher: string;
    simulation_version?: string;
  };
}

// AI生成题来源接口
export interface AIGeneratedSource {
  source_type: "AI生成";
  ai_generation: {
    model: string;
    prompt_hash?: string;
    temperature?: number;
  };
}

// 知识点接口
export interface KnowledgeNode {
  id: string;
  name: string;
  curriculum_alignment?: string;
}

// 教学元数据接口
export interface PedagogicalMetadata {
  knowledge_nodes: KnowledgeNode[];
  cognitive_level?: CognitiveLevel;
}

// 性能统计接口
export interface PerformanceMetadata {
  item_statistics?: {
    difficulty_index?: number;
    discrimination_index?: number;
    option_distribution?: Record<string, number>;
  };
  calibration_log?: Array<{
    date: string;
    adjusted_difficulty: number;
    reason?: string;
  }>;
}

// 元数据接口
export interface Metadata {
  provenance: RealExamSource | MockExamSource | AIGeneratedSource;
  pedagogical: PedagogicalMetadata;
  performance?: PerformanceMetadata;
}

// 完整问题接口
export interface Question {
  core: QuestionCore;
  evaluation: Evaluation;
  metadata: Metadata;
}

export default Question;