/**
 * 国际化配置文件
 * Internationalization configuration
 */

const translations = {
  en: {
    // Rate limiting messages
    rateLimit: {
      title: 'Rate Limit Exceeded',
      tooManyRequests: 'Too Many Requests',
      message: 'Rate limit exceeded. Please try again later.',
      suggestion: 'Please wait and try again later.',
      waiting: 'Please wait...',
      apiMessage: 'API rate limit exceeded. Please try again later.',
      authMessage: 'Too many authentication attempts. Please try again later.',
      burstMessage: 'Request rate too high. Please reduce request frequency.',
      resourceMessage: 'Rate limit for {resource} exceeded. Please try again later.'
    },
    // Common messages
    common: {
      error: 'Error',
      success: 'Success',
      warning: 'Warning',
      info: 'Information',
      loading: 'Loading...',
      retry: 'Retry',
      cancel: 'Cancel',
      confirm: 'Confirm'
    },
    // Authentication messages
    auth: {
      required: 'Authentication required',
      failed: 'Authentication failed',
      expired: 'Session expired',
      forbidden: 'Access forbidden'
    }
  },
  
  zh: {
    // 速率限制消息
    rateLimit: {
      title: '请求频率限制',
      tooManyRequests: '请求过于频繁',
      message: '请求频率超限，请稍后再试。',
      suggestion: '请稍等片刻后重试。',
      waiting: '请稍等...',
      apiMessage: 'API 请求频率超限，请稍后再试。',
      authMessage: '身份验证尝试次数过多，请稍后再试。',
      burstMessage: '请求频率过高，请降低请求频率。',
      resourceMessage: '{resource} 请求频率超限，请稍后再试。'
    },
    // 通用消息
    common: {
      error: '错误',
      success: '成功',
      warning: '警告',
      info: '信息',
      loading: '加载中...',
      retry: '重试',
      cancel: '取消',
      confirm: '确认'
    },
    // 身份验证消息
    auth: {
      required: '需要身份验证',
      failed: '身份验证失败',
      expired: '会话已过期',
      forbidden: '访问被禁止'
    }
  },
  
  'zh-CN': {
    // 简体中文 (复用 zh 的配置)
    rateLimit: {
      title: '请求频率限制',
      tooManyRequests: '请求过于频繁',
      message: '请求频率超限，请稍后再试。',
      suggestion: '请稍等片刻后重试。',
      waiting: '请稍等...',
      apiMessage: 'API 请求频率超限，请稍后再试。',
      authMessage: '身份验证尝试次数过多，请稍后再试。',
      burstMessage: '请求频率过高，请降低请求频率。',
      resourceMessage: '{resource} 请求频率超限，请稍后再试。'
    },
    common: {
      error: '错误',
      success: '成功',
      warning: '警告',
      info: '信息',
      loading: '加载中...',
      retry: '重试',
      cancel: '取消',
      confirm: '确认'
    },
    auth: {
      required: '需要身份验证',
      failed: '身份验证失败',
      expired: '会话已过期',
      forbidden: '访问被禁止'
    }
  },
  
  'zh-TW': {
    // 繁体中文
    rateLimit: {
      title: '請求頻率限制',
      tooManyRequests: '請求過於頻繁',
      message: '請求頻率超限，請稍後再試。',
      suggestion: '請稍等片刻後重試。',
      waiting: '請稍等...',
      apiMessage: 'API 請求頻率超限，請稍後再試。',
      authMessage: '身份驗證嘗試次數過多，請稍後再試。',
      burstMessage: '請求頻率過高，請降低請求頻率。',
      resourceMessage: '{resource} 請求頻率超限，請稍後再試。'
    },
    common: {
      error: '錯誤',
      success: '成功',
      warning: '警告',
      info: '資訊',
      loading: '載入中...',
      retry: '重試',
      cancel: '取消',
      confirm: '確認'
    },
    auth: {
      required: '需要身份驗證',
      failed: '身份驗證失敗',
      expired: '會話已過期',
      forbidden: '存取被禁止'
    }
  }
};

/**
 * 获取翻译文本
 * @param {string} key - 翻译键，支持点分隔的嵌套路径
 * @param {string} lang - 语言代码
 * @param {Object} params - 参数对象，用于替换占位符
 * @returns {string} 翻译后的文本
 */
function getTranslation(key, lang = 'en', params = {}) {
  // 标准化语言代码
  const normalizedLang = normalizeLang(lang);
  
  // 获取翻译对象
  const langTranslations = translations[normalizedLang] || translations.en;
  
  // 通过点分隔的路径获取嵌套的翻译文本
  const keys = key.split('.');
  let result = langTranslations;
  
  for (const k of keys) {
    if (result && typeof result === 'object' && k in result) {
      result = result[k];
    } else {
      // 如果找不到翻译，尝试使用英文
      result = translations.en;
      for (const fallbackKey of keys) {
        if (result && typeof result === 'object' && fallbackKey in result) {
          result = result[fallbackKey];
        } else {
          result = key; // 最后的回退，返回原始键
          break;
        }
      }
      break;
    }
  }
  
  // 如果结果不是字符串，返回原始键
  if (typeof result !== 'string') {
    return key;
  }
  
  // 替换占位符
  return replacePlaceholders(result, params);
}

/**
 * 标准化语言代码
 * @param {string} lang - 原始语言代码
 * @returns {string} 标准化后的语言代码
 */
function normalizeLang(lang) {
  if (!lang) return 'en';
  
  // 转换为小写
  const normalized = lang.toLowerCase();
  
  // 处理常见的语言代码映射
  const langMap = {
    'zh-cn': 'zh-CN',
    'zh-tw': 'zh-TW',
    'zh-hk': 'zh-TW',
    'zh-sg': 'zh-CN',
    'chinese': 'zh',
    'english': 'en'
  };
  
  return langMap[normalized] || normalized;
}

/**
 * 替换字符串中的占位符
 * @param {string} text - 包含占位符的文本
 * @param {Object} params - 参数对象
 * @returns {string} 替换后的文本
 */
function replacePlaceholders(text, params) {
  return text.replace(/\{(\w+)\}/g, (match, key) => {
    return params[key] !== undefined ? params[key] : match;
  });
}

/**
 * 从请求中检测语言
 * @param {Object} req - Express 请求对象
 * @returns {string} 检测到的语言代码
 */
function detectLanguage(req) {
  // 1. 检查查询参数
  if (req.query.lang) {
    return normalizeLang(req.query.lang);
  }
  
  // 2. 检查自定义头部
  if (req.headers['x-language']) {
    return normalizeLang(req.headers['x-language']);
  }
  
  // 3. 检查 Accept-Language 头部
  if (req.headers['accept-language']) {
    const acceptLang = req.headers['accept-language'];
    // 解析 Accept-Language 头部，获取优先级最高的语言
    const languages = acceptLang.split(',').map(lang => {
      const [code, priority] = lang.trim().split(';q=');
      return {
        code: code.trim(),
        priority: priority ? parseFloat(priority) : 1.0
      };
    });
    
    // 按优先级排序
    languages.sort((a, b) => b.priority - a.priority);
    
    // 返回第一个支持的语言
    for (const lang of languages) {
      const normalized = normalizeLang(lang.code);
      if (translations[normalized]) {
        return normalized;
      }
    }
  }
  
  // 4. 默认返回英文
  return 'en';
}

/**
 * 创建国际化中间件
 * @returns {Function} Express 中间件函数
 */
function createI18nMiddleware() {
  return (req, res, next) => {
    // 检测语言
    const lang = detectLanguage(req);
    
    // 添加到请求对象
    req.lang = lang;
    
    // 添加翻译函数到请求对象
    req.t = (key, params = {}) => getTranslation(key, lang, params);
    
    // 添加到响应对象的 locals（用于模板）
    res.locals.lang = lang;
    res.locals.t = req.t;
    
    next();
  };
}

/**
 * 获取所有支持的语言
 * @returns {Array} 支持的语言代码数组
 */
function getSupportedLanguages() {
  return Object.keys(translations);
}

module.exports = {
  translations,
  getTranslation,
  normalizeLang,
  detectLanguage,
  createI18nMiddleware,
  getSupportedLanguages,
  // 便捷函数
  t: getTranslation
};