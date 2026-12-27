const settings = require('../settings');
const { sendButtons } = require('../lib/interactive');

async function ownerCommand(sock, chatId, message) {
    const vcard = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${settings.botOwner} (${settings.botName})`,
        `ORG:${settings.botName};`,
        `TEL;type=CELL;type=VOICE;waid=${settings.ownerNumber}:+${settings.ownerNumber}`,
        'END:VCARD',
    ].join('\n');

    await sock.sendMessage(chatId, {
        contacts: {
            displayName: `${settings.botOwner} (${settings.botName})`,
            contacts: [{ vcard }],
        },
    }, { quoted: message });

    await sendButtons(sock, chatId, {
        title: `👤 مطور ${settings.botName}`,
        body: `الاسم: *${settings.botOwner}*\nالرقم: *+${settings.ownerNumber}*\nالنسخة: *${settings.version}*`,
        footer: settings.botName,
        buttons: [
            { text: '💬 تواصل واتساب', url: `https://wa.me/${settings.ownerNumber}` },
            { id: '.menu', text: '📋 القائمة' },
        ],
        quoted: message,
    });
}

module.exports = ownerCommand;
