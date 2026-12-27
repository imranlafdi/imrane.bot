const os = require('os');
const fs = require('fs');
const path = require('path');
const settings = require('../settings');
const { sendButtons } = require('../lib/interactive');

function formatUptime(sec) {
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    return `${d}d ${h}h ${m}m ${s}s`;
}

async function systemCommand(sock, chatId, message) {
    try {
        const mem = process.memoryUsage();
        const rssMb = (mem.rss / 1024 / 1024).toFixed(1);
        const heapMb = (mem.heapUsed / 1024 / 1024).toFixed(1);
        const totalRamGb = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1);
        const freeRamGb = (os.freemem() / 1024 / 1024 / 1024).toFixed(1);
        const cmdCount = fs.readdirSync(path.join(__dirname, '../commands')).filter((f) => f.endsWith('.js')).length;

        const body = [
            `╭── *حالة النظام • ${settings.botName}* ──╮`,
            `│`,
            `│ ⚡ *النسخة:* ${settings.version}`,
            `│ 👤 *المطور:* ${settings.botOwner} (+${settings.ownerNumber})`,
            `│ 🔐 *طريقة الربط:* Pairing Code فقط`,
            `│ 📦 *عدد الأوامر:* ${cmdCount} أمر`,
            `│ ⏱️ *مدة التشغيل:* ${formatUptime(process.uptime())}`,
            `│`,
            `│ 🧠 *RAM (البوت):* ${rssMb} MB (Heap: ${heapMb} MB)`,
            `│ 💻 *RAM (السيرفر):* ${freeRamGb}/${totalRamGb} GB فاضي`,
            `│ 🖥️ *المعالج:* ${os.cpus().length} cores (${os.arch()})`,
            `│ 🟢 *Node.js:* ${process.version}`,
            `│ 🌍 *التوقيت:* ${settings.timezone}`,
            `│`,
            `╰───────────────────────╯`,
        ].join('\n');

        await sendButtons(sock, chatId, {
            title: '📊 تشخيص السيرفر',
            body,
            footer: `${settings.botName} • 2027 Health Monitor`,
            buttons: [
                { id: '.ping', text: '🏓 السرعة' },
                { id: '.settings', text: '⚙️ الإعدادات' },
                { id: '.menu', text: '📋 القائمة' },
            ],
            quoted: message,
        });
    } catch (err) {
        console.error('[system] error:', err?.message || err);
        await sock.sendMessage(chatId, { text: '❌ وقع خطأ فـ قراءة معلومات النظام.' }, { quoted: message });
    }
}

module.exports = systemCommand;
