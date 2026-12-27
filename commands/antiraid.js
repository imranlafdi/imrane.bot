const fs = require('fs');
const path = require('path');
const isAdmin = require('../lib/isAdmin');
const { sendButtons } = require('../lib/interactive');

const DATA_FILE = path.join(__dirname, '../data/antiraid.json');
const joinTracker = new Map(); // chatId -> timestamps[]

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

function isAntiRaidEnabled(chatId) {
    const cfg = readConfig();
    return Boolean(cfg[chatId]?.enabled);
}

/**
 * Monitor group-participants.update for sudden join floods (raids).
 */
async function handleAntiRaid(sock, update) {
    try {
        if (!update || update.action !== 'add') return false;
        const chatId = update.id;
        if (!chatId?.endsWith('@g.us')) return false;

        const cfg = readConfig();
        const groupCfg = cfg[chatId];
        if (!groupCfg?.enabled) return false;

        const maxJoins = Number(groupCfg.maxJoins) || 5;
        const windowMs = (Number(groupCfg.windowSec) || 15) * 1000;
        const now = Date.now();

        const list = (joinTracker.get(chatId) || []).filter((t) => now - t < windowMs);
        const incoming = Array.isArray(update.participants) ? update.participants.length : 1;
        for (let i = 0; i < incoming; i++) list.push(now);
        joinTracker.set(chatId, list);

        if (list.length >= maxJoins) {
            joinTracker.set(chatId, []);
            try {
                await sock.groupSettingUpdate(chatId, 'announcement');
            } catch {}
            await sock.sendMessage(chatId, {
                text: `🚨 *إنذار Anti-Raid!*\nتم رصد دخول بزاف دالأعضاء دقة وحدة (${list.length} فـ ${groupCfg.windowSec || 15} ثانية).\nتم *قفل الجروب مؤقتا* (الآدمن فقط) للحماية 🔒`,
            });
            return true;
        }
        return false;
    } catch (err) {
        console.error('[antiraid] error:', err?.message || err);
        return false;
    }
}

async function antiraidCommand(sock, chatId, message, args = []) {
    if (!chatId.endsWith('@g.us')) {
        return sock.sendMessage(chatId, { text: '❌ هاد الأمر خدام غير فالجروبات.' }, { quoted: message });
    }
    const senderId = message.key.participant || message.key.remoteJid;
    const { isSenderAdmin } = await isAdmin(sock, chatId, senderId);
    if (!isSenderAdmin && !message.key.fromMe) {
        return sock.sendMessage(chatId, { text: '❌ غير الآدمن اللي يقدر يتحكم فـ Anti-Raid.' }, { quoted: message });
    }

    const cfg = readConfig();
    const current = cfg[chatId] || { enabled: false, maxJoins: 5, windowSec: 15 };
    const sub = (args[0] || '').toLowerCase();

    if (sub === 'on') {
        current.enabled = true;
        cfg[chatId] = current;
        writeConfig(cfg);
        return sock.sendMessage(chatId, {
            text: `✅ تم *تفعيل* Anti-Raid!\nإلا دخلو *${current.maxJoins}* أعضاء فـ *${current.windowSec}* ثانية، الجروب غادي يتقفل أوتوماتيكيا 🔒`,
        }, { quoted: message });
    }

    if (sub === 'off') {
        current.enabled = false;
        cfg[chatId] = current;
        writeConfig(cfg);
        return sock.sendMessage(chatId, { text: '🛑 تم *إيقاف* Anti-Raid فهاد الجروب.' }, { quoted: message });
    }

    return sendButtons(sock, chatId, {
        title: '🚨 حماية Anti-Raid',
        body: [
            `• الحالة: ${current.enabled ? '✅ مشغل' : '❌ طافي'}`,
            `• الحد: *${current.maxJoins}* انضمامات فـ *${current.windowSec}* ثانية`,
            ``,
            `ملي كيوقع هجوم دالـ bots ولا دخول جماعي، البوت كيقفل الجروب أوتوماتيكيا!`,
        ].join('\n'),
        buttons: [
            { id: '.antiraid on', text: '✅ تفعيل' },
            { id: '.antiraid off', text: '❌ إيقاف' },
            { id: '.settings', text: '⚙️ الإعدادات' },
        ],
        quoted: message,
    });
}

module.exports = {
    antiraidCommand,
    handleAntiRaid,
    isAntiRaidEnabled,
};
