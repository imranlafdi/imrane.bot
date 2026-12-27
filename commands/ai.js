const axios = require('axios');
const settings = require('../settings');
const APIs = require('../lib/api');
const { sendButtons } = require('../lib/interactive');

// Lightweight per-chat conversation memory (max 10 turns per chat)
const chatMemory = new Map();
const MAX_TURNS = 10;

function getHistory(chatId) {
    return chatMemory.get(chatId) || [];
}

function pushTurn(chatId, role, text) {
    const history = getHistory(chatId);
    history.push({ role, text: String(text || '').slice(0, 1000) });
    while (history.length > MAX_TURNS) history.shift();
    chatMemory.set(chatId, history);
}

function resetAiMemory(chatId) {
    chatMemory.delete(chatId);
}

function buildContextPrompt(chatId, query) {
    const history = getHistory(chatId);
    if (history.length === 0) return query;
    const context = history
        .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}: ${t.text}`)
        .join('\n');
    return `You are imrane.bot, a smart, helpful 2027 WhatsApp assistant. Reply concisely in the user's language (if they write Arabic or Moroccan Darija, reply clearly in simple Arabic/Darija with Western digits 0-9).\n\nConversation so far:\n${context}\n\nUser: ${query}\nAssistant:`;
}

async function callGeminiOfficial(prompt) {
    const key = settings.geminiApiKey;
    if (!key) throw new Error('GEMINI_API_KEY not set');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`;
    const { data } = await axios.post(
        url,
        {
            contents: [{ parts: [{ text: prompt }] }],
        },
        { timeout: 30000 }
    );
    const answer = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!answer) throw new Error('Gemini returned empty text');
    return answer;
}

async function callOpenAIOfficial(chatId, query) {
    const key = settings.openaiApiKey;
    if (!key) throw new Error('OPENAI_API_KEY not set');
    const messages = [
        {
            role: 'system',
            content: 'You are imrane.bot, a helpful 2027 WhatsApp assistant. Reply concisely in the user language (if Arabic/Darija, use simple Moroccan Darija/Arabic with Western digits 0-9).',
        },
        ...getHistory(chatId).map((t) => ({
            role: t.role === 'user' ? 'user' : 'assistant',
            content: t.text,
        })),
        { role: 'user', content: query },
    ];
    const { data } = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        {
            model: 'gpt-4o-mini',
            messages,
            max_tokens: 800,
        },
        {
            headers: { Authorization: `Bearer ${key}` },
            timeout: 30000,
        }
    );
    const answer = data?.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new Error('OpenAI returned empty text');
    return answer;
}

async function aiCommand(sock, chatId, message) {
    try {
        const text =
            message.message?.conversation ||
            message.message?.extendedTextMessage?.text ||
            message.message?.imageMessage?.caption ||
            '';

        // Handle .resetai shortcut
        if (/^\.(?:resetai|clearai)\b/i.test(text.trim())) {
            resetAiMemory(chatId);
            return sendButtons(sock, chatId, {
                title: '🧹 ذاكرة الذكاء الاصطناعي',
                body: 'تم مسح الذاكرة ديال المحادثة بنجاح! دابا تقدر تبدا موضوع جديد مع *.ai*.',
                buttons: [
                    { id: '.ai سلام، شكون نتا؟', text: '🤖 جرب AI' },
                    { id: '.menu', text: '📋 القائمة' },
                ],
                quoted: message,
            });
        }

        const query = text.replace(/^\.(?:ai|gpt|gemini)\s*/i, '').trim();

        if (!query) {
            return sendButtons(sock, chatId, {
                title: '🤖 الذكاء الاصطناعي — imrane.bot',
                body: [
                    'اكتب سؤالك من بعد الأمر بحال:',
                    '• `.ai شنو هي عاصمة المغرب؟`',
                    '• `.gpt كتب ليا كود HTML بسيط`',
                    '• `.gemini شرح ليا الذكاء الاصطناعي`',
                    '• `.resetai` لمسح ذاكرة المحادثة',
                    '',
                    `الذاكرة الحالية: *${getHistory(chatId).length}/${MAX_TURNS}* رسائل`,
                ].join('\n'),
                buttons: [
                    { id: '.resetai', text: '🧹 مسح الذاكرة' },
                    { id: '.menu', text: '📋 القائمة' },
                ],
                quoted: message,
            });
        }

        await sock.sendMessage(chatId, { react: { text: '🤖', key: message.key } });

        const promptWithMemory = buildContextPrompt(chatId, query);
        let answer;
        let usedProvider = '';

        const steps = [
            ['Gemini Official', () => callGeminiOfficial(promptWithMemory)],
            ['OpenAI Official', () => callOpenAIOfficial(chatId, query)],
            ['Primary AI', () => APIs.knightChatAI(promptWithMemory)],
            ['GPT API', () => APIs.knightGptAI(promptWithMemory)],
            ['Fallback AI', () => APIs.fallbackChatAI(query)],
        ];

        for (const [name, run] of steps) {
            try {
                answer = await run();
                if (answer) {
                    usedProvider = name;
                    console.log(`[ai] OK via ${name}`);
                    break;
                }
            } catch (err) {
                console.log(`[ai] ${name} skipped:`, err?.message || err);
            }
        }

        if (!answer) {
            return sock.sendMessage(
                chatId,
                { text: '❌ ما قدرناش نجيبو جواب من الذكاء الاصطناعي دابا. عاود جرب من بعد شوية.' },
                { quoted: message }
            );
        }

        pushTurn(chatId, 'user', query);
        pushTurn(chatId, 'assistant', answer);

        await sendButtons(sock, chatId, {
            title: `🤖 imrane.bot AI (${usedProvider})`,
            body: answer,
            footer: `ذاكرة: ${getHistory(chatId).length}/${MAX_TURNS} • .resetai لمسح الذاكرة`,
            buttons: [
                { id: '.resetai', text: '🧹 مسح الذاكرة' },
                { id: '.menu', text: '📋 القائمة' },
            ],
            quoted: message,
        });
    } catch (err) {
        console.error('[ai]', err?.message || err);
        await sock.sendMessage(
            chatId,
            { text: '❌ وقع خطأ فـ AI. عاود جرب من بعد.' },
            { quoted: message }
        );
    }
}

module.exports = aiCommand;
module.exports.resetAiMemory = resetAiMemory;
