const settings = require('../settings');
const { sendButtons } = require('../lib/interactive');

async function pairCommand(sock, chatId, message, q) {
    try {
        const cleanNumber = (q || '').replace(/[^0-9]/g, '') || settings.ownerNumber;

        const text = [
            `🔐 *نظام الربط بالكود — ${settings.botName}*`,
            ``,
            `البوت خدام غير بـ *Pairing Code* (تم حذف QR Code بالكامل).`,
            ``,
            `• *الرقم الافتراضي:* \`+${settings.ownerNumber}\``,
            `• *الرقم المطلوب:* \`+${cleanNumber}\``,
            ``,
            `*طريقة الربط الجديدة:*`,
            `1. وقف البوت إلا كان خدام`,
            `2. دير: \`npm run start:fresh\``,
            `3. دخل الرقم ديالك (بلا + وبلا مسافات) ولا خلي الافتراضي`,
            `4. غادي يخرج لك كود من 8 أرقام بحال \`XXXX-XXXX\``,
            `5. فواتساب: *الإعدادات ← الأجهزة المرتبطة ← ربط جهاز ← الربط برقم الهاتف*`,
            `6. دخل الكود ومبروك عليك 🚀`,
        ].join('\n');

        await sendButtons(sock, chatId, {
            title: '🔐 Pairing Code فقط',
            body: text,
            footer: `${settings.botName} • بدون QR`,
            buttons: [
                { id: '.menu', text: '📋 القائمة' },
                { id: '.settings', text: '⚙️ الإعدادات' },
                { id: '.alive', text: '✅ الحالة' },
            ],
            quoted: message,
        });
    } catch (error) {
        console.error('Error in pair command:', error);
        await sock.sendMessage(chatId, { text: '❌ وقع خطأ فـ أمر pair.' }, { quoted: message });
    }
}

module.exports = pairCommand;