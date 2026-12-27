const fs = require('fs');
const path = require('path');
const settings = require('../settings');
const { sendInteractiveList } = require('../lib/interactive');

async function helpCommand(sock, chatId, message) {
    const body = [
        `أهلا بك فـ *${settings.botName}* 🚀`,
        `النسخة: *${settings.version}*`,
        `المطور: *${settings.botOwner}* (+${settings.ownerNumber})`,
        `الربط: *Pairing Code فقط* (بلا QR)`,
        ``,
        `اضغط على الزر لتحت باش تفتح *القائمة التفاعلية* وتختار القسم اللي بغيتي، ولا كتب الأمر مباشرة بحال \`.ping\` أو \`.ai مرحبا\`.`,
    ].join('\n');

    const sections = [
        {
            title: '🌐 أوامر عامة',
            rows: [
                { id: '.alive', title: '✅ حالة البوت', description: 'شوف واش البوت خدام دابا' },
                { id: '.ping', title: '🏓 سرعة البوت', description: 'قياس البينغ والاستجابة' },
                { id: '.system', title: '📊 تشخيص النظام', description: 'RAM / CPU / Uptime' },
                { id: '.owner', title: '👤 رقم المطور', description: `تواصل مع ${settings.botOwner}` },
                { id: '.pair', title: '🔐 طريقة الربط', description: 'معلومات Pairing Code' },
                { id: '.calc 25*4', title: '🧮 آلة حاسبة', description: 'مثال: .calc (10+5)*2' },
                { id: '.info', title: 'ℹ️ معلومات البوت', description: 'تفاصيل imrane.bot 2027' },
            ],
        },
        {
            title: '🤖 الذكاء الاصطناعي (2027)',
            rows: [
                { id: '.ai شنو تقدر دير؟', title: '💬 دردشة AI', description: '.ai / .gpt / .gemini مع ذاكرة' },
                { id: '.resetai', title: '🧹 مسح ذاكرة AI', description: 'بدا محادثة جديدة' },
                { id: '.imagine futuristic car', title: '🎨 توليد صور', description: '.imagine <وصف>' },
                { id: '.tts مرحبا بكم في imrane.bot', title: '🔊 نص إلى صوت', description: '.tts <نص>' },
            ],
        },
        {
            title: '🛡️ حماية وإدارة الجروبات',
            rows: [
                { id: '.settings', title: '⚙️ إعدادات البوت', description: 'لوحة التحكم التفاعلية' },
                { id: '.antispam', title: '🛡️ Anti-Spam', description: 'منع السبام والرسائل المتكررة' },
                { id: '.antiraid', title: '🚨 Anti-Raid', description: 'قفل أوتوماتيكي ضد الهجمات' },
                { id: '.antilink', title: '🔗 Anti-Link', description: 'منع الروابط' },
                { id: '.antibadword', title: '🚫 Anti-Badword', description: 'منع السب' },
                { id: '.antitag', title: '🏷️ Anti-Tag', description: 'منع المنشن الجماعي' },
                { id: '.antibot', title: '🤖 Anti-Bot', description: 'طرد البوتات المزعجة' },
                { id: '.groupinfo', title: '👥 معلومات الجروب', description: 'عدد الأعضاء والآدمنز' },
                { id: '.staff', title: '👮 لائحة الآدمنز', description: 'عرض مشرفي الجروب' },
                { id: '.tagall', title: '📢 منشن الكل', description: 'نداء جميع الأعضاء' },
            ],
        },
        {
            title: '📥 التحميل والميديا',
            rows: [
                { id: '.play', title: '🎵 موسيقى', description: '.play <اسم الأغنية>' },
                { id: '.video', title: '🎬 فيديو يوتيوب', description: '.video <اسم الفيديو>' },
                { id: '.tiktok', title: '📱 تيك توك', description: '.tiktok <رابط>' },
                { id: '.instagram', title: '📸 انستغرام', description: '.instagram <رابط>' },
                { id: '.facebook', title: '📘 فيسبوك', description: '.facebook <رابط>' },
                { id: '.twitter', title: '🐦 تويتر/X', description: '.twitter <رابط>' },
                { id: '.sticker', title: '✨ ملصق Sticker', description: 'رد على صورة أو فيديو' },
                { id: '.vv', title: '👁️ فتح عرض مرة واحدة', description: 'رد على رسالة ViewOnce' },
            ],
        },
        {
            title: '🎮 ألعاب وترفيه',
            rows: [
                { id: '.tictactoe', title: '❌⭕ إكس أو', description: '.tictactoe @عضو' },
                { id: '.hangman', title: '🔤 لعبة التخمين', description: 'خمن الكلمة' },
                { id: '.trivia', title: '❓ أسئلة ثقافية', description: 'اختبر معلوماتك' },
                { id: '.joke', title: '😂 نكتة', description: 'نكتة عشوائية' },
                { id: '.truth', title: '🔥 صراحة', description: 'سؤال صراحة' },
                { id: '.dare', title: '⚡ تحدي', description: 'تحدي ممتع' },
            ],
        },
    ];

    try {
        const imagePath = path.join(__dirname, '../assets/bot_image.jpg');
        const imageBuffer = fs.existsSync(imagePath) ? fs.readFileSync(imagePath) : null;

        await sendInteractiveList(sock, chatId, {
            title: `🤖 ${settings.botName} • 2027`,
            body,
            footer: `${settings.botName} | +${settings.ownerNumber}`,
            buttonText: '📂 فتح القائمة التفاعلية',
            image: imageBuffer,
            sections,
            quickButtons: [
                { id: '.settings', text: '⚙️ الإعدادات' },
                { id: '.system', text: '📊 النظام' },
            ],
            quoted: message,
        });
    } catch (error) {
        console.error('Error in help command:', error);
        await sock.sendMessage(chatId, { text: body }, { quoted: message });
    }
}

module.exports = helpCommand;