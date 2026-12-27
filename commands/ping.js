const os = require('os');
const settings = require('../settings');
const { sendButtons } = require('../lib/interactive');

function formatTime(seconds) {
    const days = Math.floor(seconds / (24 * 60 * 60));
    seconds %= 24 * 60 * 60;
    const hours = Math.floor(seconds / (60 * 60));
    seconds %= 60 * 60;
    const minutes = Math.floor(seconds / 60);
    seconds = Math.floor(seconds % 60);

    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    if (seconds > 0 || parts.length === 0) parts.push(`${seconds}s`);
    return parts.join(' ');
}

async function pingCommand(sock, chatId, message) {
    try {
        const start = Date.now();
        await sock.sendMessage(chatId, { react: { text: '⚡', key: message.key } });
        const ping = Date.now() - start;
        const ramMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);

        const body = [
            `╭── *${settings.botName}* ──╮`,
            `│ 🚀 *السرعة:* ${ping} ms`,
            `│ ⏱️ *التشغيل:* ${formatTime(process.uptime())}`,
            `│ 🧠 *RAM:* ${ramMb} MB`,
            `│ 💻 *Node:* ${process.version}`,
            `│ ⚡ *النسخة:* ${settings.version}`,
            `╰────────────────────╯`,
        ].join('\n');

        await sendButtons(sock, chatId, {
            title: '🏓 Pong!',
            body,
            footer: `${settings.botName} • ${os.hostname()}`,
            buttons: [
                { id: '.system', text: '📊 تفاصيل النظام' },
                { id: '.menu', text: '📋 القائمة' },
            ],
            quoted: message,
        });
    } catch (error) {
        console.error('Error in ping command:', error);
        await sock.sendMessage(chatId, { text: '❌ ما قدرناش نقيسو السرعة دابا.' }, { quoted: message });
    }
}

module.exports = pingCommand;
