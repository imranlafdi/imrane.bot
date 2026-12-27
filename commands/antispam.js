const fs = require('fs');
const path = require('path');
const isAdmin = require('../lib/isAdmin');
const { sendButtons } = require('../lib/interactive');

const DATA_FILE = path.join(__dirname, '../data/antispam.json');
const tracker = new Map(); // key: `${chatId}:${senderId}` -> { timestamps: number[], warned: number }

function readConfig() {
    try {
        return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    } catch {
        return {};
    }
}

function writeConfig(cfg) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(cfg, null, 2));
}

function isAntiSpamEnabled(chatId) {
    const cfg = readConfig();
    return Boolean(cfg[chatId]?.enabled);
}

/**
 * Check incoming group message for spam bursts.
 * Returns true if message was handled as spam.
 */
async function handleAntiSpam(sock, chatId, message, senderId) {
    try {
        if (!chatId?.endsWith('@g.us') || message.key?.fromMe) return false;
        const cfg = readConfig();
        const groupCfg = cfg[chatId];
        if (!groupCfg?.enabled) return false;

        const maxMsgs = Number(groupCfg.maxMsgs) || 6;
        const windowMs = (Number(groupCfg.windowSec) || 5) * 1000;
        const action = groupCfg.action || 'delete'; // delete | kick

        // Skip admins
        const { isSenderAdmin, isBotAdmin } = await isAdmin(sock, chatId, senderId);
        if (isSenderAdmin) return false;

        const now = Date.now();
        const key = `${chatId}:${senderId}`;
        const entry = tracker.get(key) || { timestamps: [], warned: 0 };
        entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);
        entry.timestamps.push(now);
        tracker.set(key, entry);

        if (entry.timestamps.length > maxMsgs) {
            if (isBotAdmin) {
                try {
                    await sock.sendMessage(chatId, { delete: message.key });
                } catch {}
            }

            if (now - entry.warned > 15000) {
                entry.warned = now;
                const tag = `@${senderId.split('@')[0]}`;
                if (action === 'kick' && isBotAdmin) {
                    await sock.sendMessage(chatId, {
                        text: `🚫 ${tag} تم طردك بسبب السبام المتكرر!`,
                        mentions: [senderId],
                    });
                    try {
                        await sock.groupParticipantsUpdate(chatId, [senderId], 'remove');
                    } catch {}
                } else {
                    await sock.sendMessage(chatId, {
                        text: `⚠️ ${tag} حبس السبام! راك كتصيفط بزاف دالرسائل دقة وحدة.`,
                        mentions: [senderId],
                    });
                }
            }
            return true;
        }
        return false;
    } catch (err) {
        console.error('[antispam] error:', err?.message || err);
        return false;
    }
}

async function antispamCommand(sock, chatId, message, args = []) {
    if (!chatId.endsWith('@g.us')) {
        return sock.sendMessage(chatId, { text: '❌ هاد الأمر خدام غير فالجروبات.' }, { quoted: message });
    }
    const senderId = message.key.participant || message.key.remoteJid;
    const { isSenderAdmin } = await isAdmin(sock, chatId, senderId);
    if (!isSenderAdmin && !message.key.fromMe) {
        return sock.sendMessage(chatId, { text: '❌ غير الآدمن اللي يقدر يتحكم فـ Anti-Spam.' }, { quoted: message });
    }

    const cfg = readConfig();
    const current = cfg[chatId] || { enabled: false, maxMsgs: 6, windowSec: 5, action: 'delete' };
    const sub = (args[0] || '').toLowerCase();

    if (sub === 'on') {
        current.enabled = true;
        cfg[chatId] = current;
        writeConfig(cfg);
        return sock.sendMessage(chatId, {
            text: `✅ تم *تفعيل* Anti-Spam!\n• الحد: *${current.maxMsgs}* رسائل فـ *${current.windowSec}* ثواني\n• الإجراء: *${current.action}*`,
        }, { quoted: message });
    }

    if (sub === 'off') {
        current.enabled = false;
        cfg[chatId] = current;
        writeConfig(cfg);
        return sock.sendMessage(chatId, { text: '🛑 تم *إيقاف* Anti-Spam فهاد الجروب.' }, { quoted: message });
    }

    if (sub === 'kick' || sub === 'delete') {
        current.enabled = true;
        current.action = sub;
        cfg[chatId] = current;
        writeConfig(cfg);
        return sock.sendMessage(chatId, {
            text: `⚙️ تم ضبط إجراء Anti-Spam على: *${sub}* ✅`,
        }, { quoted: message });
    }

    return sendButtons(sock, chatId, {
        title: '🛡️ حماية Anti-Spam',
        body: [
            `• الحالة: ${current.enabled ? '✅ مشغل' : '❌ طافي'}`,
            `• الحد: *${current.maxMsgs}* رسائل فـ *${current.windowSec}* ثواني`,
            `• الإجراء: *${current.action}*`,
            ``,
            `الاستعمال:`,
            `• \`.antispam on\` / \`.antispam off\``,
            `• \`.antispam delete\` (مسح فقط)`,
            `• \`.antispam kick\` (مسح + طرد)`,
        ].join('\n'),
        buttons: [
            { id: '.antispam on', text: '✅ تفعيل' },
            { id: '.antispam off', text: '❌ إيقاف' },
            { id: '.antispam kick', text: '🚫 وضع الطرد' },
        ],
        quoted: message,
    });
}

module.exports = {
    antispamCommand,
    handleAntiSpam,
    isAntiSpamEnabled,
};
