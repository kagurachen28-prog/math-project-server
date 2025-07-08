/**
 * 速率限制错误消息国际化模块
 * Rate limit error messages internationalization module
 */

const { getTranslation, detectLanguage } = require('../config/i18n');

/**
 * 获取标准错误消息
 * @param {Object} req - Express 请求对象
 * @param {number} retryAfter - 重试等待时间（秒）
 * @returns {Object} 错误响应对象
 */
function getStandardErrorMessage(req, retryAfter = 900) {
  const lang = detectLanguage(req);
  
  return {
    error: getTranslation('rateLimit.message', lang),
    title: getTranslation('rateLimit.title', lang),
    suggestion: getTranslation('rateLimit.suggestion', lang),
    retryAfter,
    timestamp: new Date().toISOString(),
    lang
  };
}

/**
 * 获取 API 错误消息
 * @param {Object} req - Express 请求对象
 * @param {number} retryAfter - 重试等待时间（秒）
 * @returns {Object} 错误响应对象
 */
function getApiErrorMessage(req, retryAfter = 300) {
  const lang = detectLanguage(req);
  
  return {
    error: getTranslation('rateLimit.apiMessage', lang),
    title: getTranslation('rateLimit.title', lang),
    suggestion: getTranslation('rateLimit.suggestion', lang),
    retryAfter,
    timestamp: new Date().toISOString(),
    lang
  };
}

/**
 * 获取身份验证错误消息
 * @param {Object} req - Express 请求对象
 * @param {number} retryAfter - 重试等待时间（秒）
 * @returns {Object} 错误响应对象
 */
function getAuthErrorMessage(req, retryAfter = 3600) {
  const lang = detectLanguage(req);
  
  return {
    error: getTranslation('rateLimit.authMessage', lang),
    title: getTranslation('rateLimit.title', lang),
    suggestion: getTranslation('rateLimit.suggestion', lang),
    retryAfter,
    timestamp: new Date().toISOString(),
    lang
  };
}

/**
 * 获取突发请求错误消息
 * @param {Object} req - Express 请求对象
 * @returns {Object} 错误响应对象
 */
function getBurstErrorMessage(req) {
  const lang = detectLanguage(req);
  
  return {
    error: getTranslation('rateLimit.burstMessage', lang),
    title: getTranslation('rateLimit.tooManyRequests', lang),
    suggestion: getTranslation('rateLimit.suggestion', lang),
    timestamp: new Date().toISOString(),
    lang
  };
}

/**
 * 获取资源特定错误消息
 * @param {Object} req - Express 请求对象
 * @param {string} resource - 资源类型
 * @param {number} retryAfter - 重试等待时间（秒）
 * @returns {Object} 错误响应对象
 */
function getResourceErrorMessage(req, resource, retryAfter = 300) {
  const lang = detectLanguage(req);
  
  return {
    error: getTranslation('rateLimit.resourceMessage', lang, { resource }),
    title: getTranslation('rateLimit.title', lang),
    suggestion: getTranslation('rateLimit.suggestion', lang),
    retryAfter,
    timestamp: new Date().toISOString(),
    lang
  };
}

/**
 * 生成前端显示的错误页面数据
 * @param {Object} req - Express 请求对象
 * @param {string} type - 错误类型 (standard|api|auth|burst|resource)
 * @param {Object} options - 额外选项
 * @returns {Object} 前端页面数据
 */
function generateErrorPageData(req, type = 'standard', options = {}) {
  const lang = detectLanguage(req);
  const { retryAfter = 300, resource } = options;
  
  let errorMessage;
  switch (type) {
    case 'api':
      errorMessage = getApiErrorMessage(req, retryAfter);
      break;
    case 'auth':
      errorMessage = getAuthErrorMessage(req, retryAfter);
      break;
    case 'burst':
      errorMessage = getBurstErrorMessage(req);
      break;
    case 'resource':
      errorMessage = getResourceErrorMessage(req, resource, retryAfter);
      break;
    default:
      errorMessage = getStandardErrorMessage(req, retryAfter);
  }
  
  return {
    ...errorMessage,
    // 前端页面需要的额外数据
    pageData: {
      showCountdown: true,
      countdownSeconds: retryAfter,
      showRetryButton: true,
      waitingText: getTranslation('rateLimit.waiting', lang),
      retryText: getTranslation('common.retry', lang),
      type
    }
  };
}

/**
 * 创建错误响应处理函数
 * @param {string} type - 错误类型
 * @param {Object} defaultOptions - 默认选项
 * @returns {Function} 错误处理函数
 */
function createErrorHandler(type, defaultOptions = {}) {
  return (req, res, next, options = {}) => {
    const mergedOptions = { ...defaultOptions, ...options };
    const errorData = generateErrorPageData(req, type, mergedOptions);
    
    // 检查是否是 API 请求
    const isApiRequest = req.path.startsWith('/api/') || 
                        req.headers['content-type']?.includes('application/json') ||
                        req.headers.accept?.includes('application/json');
    
    if (isApiRequest) {
      // API 请求返回 JSON
      res.status(429).json(errorData);
    } else {
      // 浏览器请求返回 HTML 页面
      res.status(429).render('rate-limit-error', errorData);
    }
  };
}

/**
 * 计算重试时间（以秒为单位）
 * @param {number} windowMs - 窗口时间（毫秒）
 * @returns {number} 重试时间（秒）
 */
function calculateRetryAfter(windowMs) {
  return Math.ceil(windowMs / 1000);
}

/**
 * 格式化时间显示
 * @param {number} seconds - 秒数
 * @param {string} lang - 语言代码
 * @returns {string} 格式化后的时间字符串
 */
function formatTime(seconds, lang = 'en') {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  
  if (lang.startsWith('zh')) {
    if (minutes > 0) {
      return `${minutes}分${remainingSeconds}秒`;
    }
    return `${remainingSeconds}秒`;
  } else {
    if (minutes > 0) {
      return `${minutes}m ${remainingSeconds}s`;
    }
    return `${remainingSeconds}s`;
  }
}

module.exports = {
  getStandardErrorMessage,
  getApiErrorMessage,
  getAuthErrorMessage,
  getBurstErrorMessage,
  getResourceErrorMessage,
  generateErrorPageData,
  createErrorHandler,
  calculateRetryAfter,
  formatTime
};