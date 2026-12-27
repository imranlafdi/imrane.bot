require('dotenv').config();

const settings = {
  packname: 'imrane.bot',
  author: 'imrane.bot',
  botName: 'imrane.bot',
  botOwner: 'imrane',
  ownerNumber: process.env.OWNER_NUMBER || '212771095348',
  prefix: process.env.BOT_PREFIX || '.',
  commandMode: process.env.BOT_MODE || 'public',
  giphyApiKey: process.env.GIPHY_API_KEY || 'qnl7ssQChTdPjsKta2Ax2LMaGXz303tq',
  maxStoreMessages: Number(process.env.MAX_STORE_MESSAGES) || 30,
  storeWriteInterval: Number(process.env.STORE_WRITE_INTERVAL) || 10000,
  description: 'بوت واتساب متطور 2027 بأزرار تفاعلية وذكاء اصطناعي وحماية قوية للجروبات',
  version: '2027.1.0',
  timezone: process.env.TZ || 'Africa/Casablanca',
  healthPort: Number(process.env.PORT || process.env.HEALTH_PORT) || 3000,
  // Optional AI API keys (env vars recommended)
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  // Optional media backend APIs (kept for downloaders)
  mediaApiUrl: process.env.MEDIA_API_URL || process.env.KNIGHT_API_URL || 'https://knightbotapi.stream',
  mediaApiKey: process.env.MEDIA_API_KEY || process.env.KNIGHT_API_KEY || 'knight',
  knightApiUrl: process.env.KNIGHT_API_URL || process.env.MEDIA_API_URL || 'https://knightbotapi.stream',
  knightApiKey: process.env.KNIGHT_API_KEY || process.env.MEDIA_API_KEY || 'knight',
  princeApiUrl: process.env.PRINCE_API_URL || 'https://api.princetechn.com',
  princeApiKey: process.env.PRINCE_API_KEY || 'prince',
  // Auto-clean settings
  maxRamMb: Number(process.env.MAX_RAM_MB) || 450,
  autoCleanIntervalMs: 10 * 60 * 1000,
  // Interactive buttons toggle (fallback to text automatically if WhatsApp rejects)
  interactiveButtons: process.env.INTERACTIVE_BUTTONS !== 'false',
};

module.exports = settings;
