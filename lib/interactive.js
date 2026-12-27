/**
 * imrane.bot 2027 - Interactive Buttons & Lists Engine
 * Supports WhatsApp NativeFlow interactiveMessage (quick_reply, single_select, cta_copy, cta_url)
 * with automatic plain-text fallback so commands never break.
 */
const {
    generateWAMessageFromContent,
    prepareWAMessageMedia,
    proto,
} = require('@whiskeysockets/baileys');
const settings = require('../settings');

/**
 * Extract selected command/ID from any incoming interactive/button/list reply message.
 */
function extractInteractiveId(message) {
    if (!message?.message) return '';
    const m = message.message;

    // 1. Legacy buttonsResponseMessage
    if (m.buttonsResponseMessage?.selectedButtonId) {
        return String(m.buttonsResponseMessage.selectedButtonId).trim();
    }

    // 2. Legacy listResponseMessage
    if (m.listResponseMessage?.singleSelectReply?.selectedRowId) {
        return String(m.listResponseMessage.singleSelectReply.selectedRowId).trim();
    }

    // 3. Modern templateButtonReplyMessage
    if (m.templateButtonReplyMessage?.selectedId) {
        return String(m.templateButtonReplyMessage.selectedId).trim();
    }

    // 4. Modern NativeFlow interactiveResponseMessage
    const nfr = m.interactiveResponseMessage?.nativeFlowResponseMessage;
    if (nfr?.paramsJson) {
        try {
            const parsed = JSON.parse(nfr.paramsJson);
            if (parsed?.id) return String(parsed.id).trim();
            if (parsed?.selectedId) return String(parsed.selectedId).trim();
            if (parsed?.rowId) return String(parsed.rowId).trim();
        } catch {
            // ignore malformed JSON
        }
    }

    return '';
}

/**
 * Build a fallback plain text version when interactive messages are disabled or fail.
 */
function buildFallbackText({ title, body, footer, buttons = [], sections = [] }) {
    const lines = [];
    if (title) lines.push(`*${title}*`);
    if (body) lines.push(body);

    if (buttons.length > 0) {
        lines.push('');
        lines.push('🔘 *اختيارات سريعة:*');
        for (const btn of buttons) {
            if (btn.url) {
                lines.push(`• ${btn.text}: ${btn.url}`);
            } else if (btn.id) {
                lines.push(`• ${btn.text} ← \`${btn.id}\``);
            } else {
                lines.push(`• ${btn.text}`);
            }
        }
    }

    if (sections.length > 0) {
        lines.push('');
        for (const sec of sections) {
            if (sec.title) lines.push(`*${sec.title}*`);
            for (const row of (sec.rows || [])) {
                lines.push(`• \`${row.id}\` — ${row.title}`);
            }
            lines.push('');
        }
    }

    if (footer) lines.push(`\n_${footer}_`);
    return lines.join('\n').trim();
}

/**
 * Build header object (with optional image buffer).
 */
async function buildHeader(sock, title, image) {
    if (image && Buffer.isBuffer(image)) {
        try {
            const media = await prepareWAMessageMedia(
                { image },
                { upload: sock.waUploadToServer }
            );
            return proto.Message.InteractiveMessage.Header.create({
                title: title || '',
                hasMediaAttachment: true,
                imageMessage: media.imageMessage,
            });
        } catch (err) {
            console.warn('[interactive] image header upload failed, using text header:', err?.message || err);
        }
    }
    return proto.Message.InteractiveMessage.Header.create({
        title: title || '',
        hasMediaAttachment: false,
    });
}

/**
 * Send NativeFlow quick reply / CTA buttons with automatic fallback.
 * @param {object} sock - Baileys socket
 * @param {string} chatId - Destination JID
 * @param {object} opts
 * @param {string} [opts.title] - Header title
 * @param {string} opts.body - Main message body
 * @param {string} [opts.footer] - Footer text
 * @param {Buffer|null} [opts.image] - Optional header image buffer
 * @param {Array<{id?:string, text:string, url?:string, copy?:string}>} [opts.buttons] - Up to 4 buttons
 * @param {object} [opts.quoted] - Optional quoted message
 */
async function sendButtons(sock, chatId, opts = {}) {
    const {
        title = '',
        body = '',
        footer = `${settings.botName} • 2027`,
        image = null,
        buttons = [],
        quoted = undefined,
    } = opts;

    const fallbackText = buildFallbackText({ title, body, footer, buttons });

    if (!settings.interactiveButtons || buttons.length === 0) {
        if (image && Buffer.isBuffer(image)) {
            return sock.sendMessage(chatId, { image, caption: fallbackText }, { quoted });
        }
        return sock.sendMessage(chatId, { text: fallbackText }, { quoted });
    }

    try {
        const nativeButtons = buttons.slice(0, 4).map((btn) => {
            if (btn.url) {
                return {
                    name: 'cta_url',
                    buttonParamsJson: JSON.stringify({
                        display_text: btn.text,
                        url: btn.url,
                        merchant_url: btn.url,
                    }),
                };
            }
            if (btn.copy) {
                return {
                    name: 'cta_copy',
                    buttonParamsJson: JSON.stringify({
                        display_text: btn.text,
                        copy_code: btn.copy,
                    }),
                };
            }
            return {
                name: 'quick_reply',
                buttonParamsJson: JSON.stringify({
                    display_text: btn.text,
                    id: btn.id || btn.text,
                }),
            };
        });

        const header = await buildHeader(sock, title, image);

        const msg = generateWAMessageFromContent(
            chatId,
            {
                viewOnceMessage: {
                    message: {
                        messageContextInfo: {
                            deviceListMetadata: {},
                            deviceListMetadataVersion: 2,
                        },
                        interactiveMessage: proto.Message.InteractiveMessage.create({
                            body: proto.Message.InteractiveMessage.Body.create({ text: body }),
                            footer: proto.Message.InteractiveMessage.Footer.create({ text: footer }),
                            header,
                            nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
                                buttons: nativeButtons,
                            }),
                        }),
                    },
                },
            },
            { userJid: sock.user?.id, quoted }
        );

        await sock.relayMessage(chatId, msg.message, { messageId: msg.key.id });
        return msg;
    } catch (err) {
        console.warn('[interactive] sendButtons fallback:', err?.message || err);
        if (image && Buffer.isBuffer(image)) {
            return sock.sendMessage(chatId, { image, caption: fallbackText }, { quoted });
        }
        return sock.sendMessage(chatId, { text: fallbackText }, { quoted });
    }
}

/**
 * Send NativeFlow interactive list menu (single_select) + optional quick reply buttons.
 * @param {object} sock
 * @param {string} chatId
 * @param {object} opts
 * @param {string} [opts.title]
 * @param {string} opts.body
 * @param {string} [opts.footer]
 * @param {string} [opts.buttonText] - Label of the list opener button
 * @param {Buffer|null} [opts.image]
 * @param {Array<{title:string, rows:Array<{id:string, title:string, description?:string}>}>} opts.sections
 * @param {Array<{id:string, text:string}>} [opts.quickButtons] - Optional quick reply buttons alongside list
 * @param {object} [opts.quoted]
 */
async function sendInteractiveList(sock, chatId, opts = {}) {
    const {
        title = settings.botName,
        body = '',
        footer = `${settings.botName} • 2027`,
        buttonText = '📂 فتح القائمة',
        image = null,
        sections = [],
        quickButtons = [],
        quoted = undefined,
    } = opts;

    const fallbackText = buildFallbackText({
        title,
        body,
        footer,
        buttons: quickButtons,
        sections,
    });

    if (!settings.interactiveButtons || sections.length === 0) {
        if (image && Buffer.isBuffer(image)) {
            return sock.sendMessage(chatId, { image, caption: fallbackText }, { quoted });
        }
        return sock.sendMessage(chatId, { text: fallbackText }, { quoted });
    }

    try {
        const formattedSections = sections.map((sec) => ({
            title: sec.title || 'أوامر',
            rows: (sec.rows || []).map((r) => ({
                header: r.header || '',
                title: r.title || r.id,
                description: r.description || '',
                id: r.id,
            })),
        }));

        const nativeButtons = [
            {
                name: 'single_select',
                buttonParamsJson: JSON.stringify({
                    title: buttonText,
                    sections: formattedSections,
                }),
            },
            ...quickButtons.slice(0, 2).map((btn) => ({
                name: 'quick_reply',
                buttonParamsJson: JSON.stringify({
                    display_text: btn.text,
                    id: btn.id,
                }),
            })),
        ];

        const header = await buildHeader(sock, title, image);

        const msg = generateWAMessageFromContent(
            chatId,
            {
                viewOnceMessage: {
                    message: {
                        messageContextInfo: {
                            deviceListMetadata: {},
                            deviceListMetadataVersion: 2,
                        },
                        interactiveMessage: proto.Message.InteractiveMessage.create({
                            body: proto.Message.InteractiveMessage.Body.create({ text: body }),
                            footer: proto.Message.InteractiveMessage.Footer.create({ text: footer }),
                            header,
                            nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
                                buttons: nativeButtons,
                            }),
                        }),
                    },
                },
            },
            { userJid: sock.user?.id, quoted }
        );

        await sock.relayMessage(chatId, msg.message, { messageId: msg.key.id });
        return msg;
    } catch (err) {
        console.warn('[interactive] sendInteractiveList fallback:', err?.message || err);
        if (image && Buffer.isBuffer(image)) {
            return sock.sendMessage(chatId, { image, caption: fallbackText }, { quoted });
        }
        return sock.sendMessage(chatId, { text: fallbackText }, { quoted });
    }
}

module.exports = {
    extractInteractiveId,
    sendButtons,
    sendInteractiveList,
    buildFallbackText,
};
