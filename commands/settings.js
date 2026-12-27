const fs = require('fs');
const settings = require('../settings');
const isOwnerOrSudo = require('../lib/isOwner');
const { sendInteractiveList } = require('../lib/interactive');

function readJsonSafe(filePath, fallback) {
    try {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
        return fallback;
    }
}

async function settingsCommand(sock, chatId, message) {
    try {
        const senderId = message.key.participant || message.key.remoteJid;
        const isOwner = await isOwnerOrSudo(senderId, sock, chatId);

        if (!message.key.fromMe && !isOwner) {
            return sock.sendMessage(chatId, { text: '❌ غير المطور (imrane) اللي يقدر يشوف الإعدادات!' }, { quoted: message });
        }

        const isGroup = chatId.endsWith('@g.us');
        const dataDir = './data';

        const mode = readJsonSafe(`${dataDir}/messageCount.json`, { isPublic: true });
        const autoStatus = readJsonSafe(`${dataDir}/autoStatus.json`, { enabled: false });
        const autoread = readJsonSafe(`${dataDir}/autoread.json`, { enabled: false });
        const autotyping = readJsonSafe(`${dataDir}/autotyping.json`, { enabled: false });
        const pmblocker = readJsonSafe(`${dataDir}/pmblocker.json`, { enabled: false });
        const anticall = readJsonSafe(`${dataDir}/anticall.json`, { enabled: false });
        const antispam = readJsonSafe(`${dataDir}/antispam.json`, {});
        const antiraid = readJsonSafe(`${dataDir}/antiraid.json`, {});
        const userGroupData = readJsonSafe(`${dataDir}/userGroupData.json`, {
            antilink: {}, antibadword: {}, welcome: {}, goodbye: {}, chatbot: {}, antitag: {},
        });
        const autoReaction = Boolean(userGroupData.autoReaction);

        const lines = [
            `⚙️ *إعدادات ${settings.botName}*`,
            ``,
            `• الوضع: *${mode.isPublic ? 'عام (Public)' : 'خاص (Private)'}*`,
            `• Auto Status: ${autoStatus.enabled ? '✅ مشغل' : '❌ طافي'}`,
            `• Autoread: ${autoread.enabled ? '✅ مشغل' : '❌ طافي'}`,
            `• Autotyping: ${autotyping.enabled ? '✅ مشغل' : '❌ طافي'}`,
            `• PM Blocker: ${pmblocker.enabled ? '✅ مشغل' : '❌ طافي'}`,
            `• Anticall: ${anticall.enabled ? '✅ مشغل' : '❌ طافي'}`,
            `• Auto Reaction: ${autoReaction ? '✅ مشغل' : '❌ طافي'}`,
        ];

        if (isGroup) {
            const al = userGroupData.antilink?.[chatId];
            const ab = userGroupData.antibadword?.[chatId];
            const at = userGroupData.antitag?.[chatId];
            const as = antispam[chatId];
            const ar = antiraid[chatId];

            lines.push('');
            lines.push(`👥 *حماية هاد الجروب:*`);
            lines.push(`• Anti-Spam: ${as?.enabled ? `✅ مشغل (${as.action || 'delete'})` : '❌ طافي'}`);
            lines.push(`• Anti-Raid: ${ar?.enabled ? '✅ مشغل' : '❌ طافي'}`);
            lines.push(`• Anti-Link: ${al ? `✅ مشغل (${al.action || 'delete'})` : '❌ طافي'}`);
            lines.push(`• Anti-Badword: ${ab ? `✅ مشغل (${ab.action || 'delete'})` : '❌ طافي'}`);
            lines.push(`• Anti-Tag: ${at?.enabled ? `✅ مشغل (${at.action || 'delete'})` : '❌ طافي'}`);
            lines.push(`• Welcome: ${userGroupData.welcome?.[chatId] ? '✅ مشغل' : '❌ طافي'}`);
            lines.push(`• Goodbye: ${userGroupData.goodbye?.[chatId] ? '✅ مشغل' : '❌ طافي'}`);
            lines.push(`• Chatbot: ${userGroupData.chatbot?.[chatId] ? '✅ مشغل' : '❌ طافي'}`);
        } else {
            lines.push('');
            lines.push(`_ملاحظة: باش تشوف إعدادات الجروب، كتب \`.settings\` وسط الجروب._`);
        }

        const sections = [
            {
                title: '🌍 إعدادات عامة',
                rows: [
                    { id: mode.isPublic ? '.mode private' : '.mode public', title: mode.isPublic ? '🔒 حولو لخاص (Private)' : '🌍 حولو لعام (Public)', description: 'تغيير وضع البوت' },
                    { id: anticall.enabled ? '.anticall off' : '.anticall on', title: anticall.enabled ? '📵 طفي Anticall' : '📵 شغل Anticall', description: 'رفض المكالمات أوتوماتيكيا' },
                    { id: autoread.enabled ? '.autoread off' : '.autoread on', title: autoread.enabled ? '👁️ طفي Autoread' : '👁️ شغل Autoread', description: 'قراءة الرسائل تلقائيا' },
                    { id: autotyping.enabled ? '.autotyping off' : '.autotyping on', title: autotyping.enabled ? '⌨️ طفي Autotyping' : '⌨️ شغل Autotyping', description: 'إظهار يكتب الآن...' },
                    { id: pmblocker.enabled ? '.pmblocker off' : '.pmblocker on', title: pmblocker.enabled ? '🚫 طفي PM Blocker' : '🚫 شغل PM Blocker', description: 'حظر الخاص' },
                ],
            },
        ];

        if (isGroup) {
            sections.push({
                title: '🛡️ حماية الجروب',
                rows: [
                    { id: antispam[chatId]?.enabled ? '.antispam off' : '.antispam on', title: antispam[chatId]?.enabled ? '🛑 طفي Anti-Spam' : '🛡️ شغل Anti-Spam', description: 'منع السبام السريع' },
                    { id: antiraid[chatId]?.enabled ? '.antiraid off' : '.antiraid on', title: antiraid[chatId]?.enabled ? '🛑 طفي Anti-Raid' : '🚨 شغل Anti-Raid', description: 'قفل الجروب ضد الهجوم' },
                    { id: userGroupData.welcome?.[chatId] ? '.welcome off' : '.welcome on', title: userGroupData.welcome?.[chatId] ? '👋 طفي الترحيب' : '👋 شغل الترحيب', description: 'رسالة ترحيب بالأعضاء الجدد' },
                    { id: userGroupData.goodbye?.[chatId] ? '.goodbye off' : '.goodbye on', title: userGroupData.goodbye?.[chatId] ? '🚪 طفي الوداع' : '🚪 شغل الوداع', description: 'رسالة وداع' },
                ],
            });
        }

        await sendInteractiveList(sock, chatId, {
            title: `⚙️ لوحة تحكم ${settings.botName}`,
            body: lines.join('\n'),
            footer: `${settings.botName} • 2027`,
            buttonText: '🎛️ تحكم سريع',
            sections,
            quickButtons: [
                { id: '.system', text: '📊 النظام' },
                { id: '.menu', text: '📋 القائمة' },
            ],
            quoted: message,
        });
    } catch (error) {
        console.error('Error in settings command:', error);
        await sock.sendMessage(chatId, { text: '❌ وقع خطأ فـ قراءة الإعدادات.' }, { quoted: message });
    }
}

module.exports = settingsCommand;
