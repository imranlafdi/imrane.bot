const os = require('os');
const settings = require('../settings');
const { sendButtons } = require('../lib/interactive');

function formatUptime(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    return `${h}h ${m}m ${s}s`;
}

async function aliveCommand(sock, chatId, message) {
    try {
        const ramMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
        const body = [
            `✅ *${settings.botName} خدام ونشيط 100%!*`,
            ``,
            `• *النسخة:* ${settings.version}`,
            `• *المطور:* ${settings.botOwner} (+${settings.ownerNumber})`,
            `• *الوضع:* ${settings.commandMode === 'public' ? 'عام (Public)' : 'خاص (Private)'}`,
            `• *الربط:* Pairing Code فقط (بلا QR)`,
            `• *وقت التشغيل:* ${formatUptime(process.uptime())}`,
            `• *الرام:* ${ramMb} MB`,
            `• *النظام:* ${os.platform()} (${os.arch()})`,
            ``,
            `استعمل الأزرار لتحت ولا كتب *.menu* باش تشوف كاع الأوامر 👇`,
        ].join('\n');

        await sendButtons(sock, chatId, {
            title: `🤖 ${settings.botName} 2027`,
            body,
            footer: `${settings.botName} • أزرار تفاعلية`,
            buttons: [
                { id: '.menu', text: '📋 القائمة' },
                { id: '.settings', text: '⚙️ الإعدادات' },
                { id: '.ping', text: '🏓 السرعة' },
            ],
            quoted: message,
        });
    } catch (error) {
        console.error('Error in alive command:', error);
        await sock.sendMessage(chatId, { text: `✅ *${settings.botName}* خدام مزيان!` }, { quoted: message });
    }
}

module.exports = aliveCommand;