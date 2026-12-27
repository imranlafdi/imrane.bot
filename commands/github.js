const fs = require('fs');
const path = require('path');
const settings = require('../settings');
const { sendButtons } = require('../lib/interactive');

async function githubCommand(sock, chatId, message) {
    try {
        const uptimeSec = Math.floor(process.uptime());
        const hrs = Math.floor(uptimeSec / 3600);
        const mins = Math.floor((uptimeSec % 3600) / 60);

        const txt = [
            `╭── *${settings.botName} 2027* ──╮`,
            `│`,
            `│ *الاسم:* ${settings.botName}`,
            `│ *المطور:* ${settings.botOwner}`,
            `│ *النسخة:* ${settings.version}`,
            `│ *الرقم:* +${settings.ownerNumber}`,
            `│ *الربط:* Pairing Code فقط (بلا QR)`,
            `│ *وقت التشغيل:* ${hrs}h ${mins}m`,
            `│ *الوضع:* ${settings.commandMode}`,
            `│`,
            `╰────────────────────╯`,
            ``,
            `هاد البوت مبني ومعدل خصيصا باسم *imrane.bot* ✅`,
        ].join('\n');

        const imgPath = path.join(__dirname, '../assets/bot_image.jpg');
        const imageBuffer = fs.existsSync(imgPath) ? fs.readFileSync(imgPath) : null;

        await sendButtons(sock, chatId, {
            title: `${settings.botName} 2027`,
            body: txt,
            footer: 'imrane.bot • 2027 Edition',
            image: imageBuffer,
            buttons: [
                { id: '.menu', text: '📋 القائمة' },
                { id: '.owner', text: '👤 المطور' },
                { id: '.system', text: '⚡ النظام' },
            ],
            quoted: message,
        });
    } catch (error) {
        console.error('Error in github/info command:', error);
        await sock.sendMessage(chatId, { text: `🤖 *${settings.botName}* v${settings.version} — المطور: ${settings.botOwner}` }, { quoted: message });
    }
}

module.exports = githubCommand;