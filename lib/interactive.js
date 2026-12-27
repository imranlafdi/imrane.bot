/**
 * imrane.bot 2027 - Interactive Buttons & Lists Engine
 * Supports WhatsApp NativeFlow interactiveMessage (quick_reply, single_select, cta_copy, cta_url)
 * with proper <biz> additionalNodes stanza + automatic plain-text fallback.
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
 * Extract disappearing-message expiration timer from the quoted/incoming message.
 */
function getExpiration(quoted) {
    const m = quoted?.message;
    if (!m) return 0;
    return (
        m.extendedTextMessage?.contextInfo?.expiration ||
        m.imageMessage?.contextInfo?.expiration ||
        m.videoMessage?.contextInfo?.expiration ||
        m.documentMessage?.contextInfo?.expiration ||
        0
    );
}

/**
 * Build the <biz> stanza required by WhatsApp for NativeFlow interactive messages.
 */
function buildBizNodes(isList = false) {
    return [
        {
            tag: 'biz',
            attrs: {},
            content: [
                {
                    tag: 'interactive',
                    attrs: {
                        type: 'native_flow',
                        v: '1',
                    },
                    content: [
                        {
                            tag: 'native_flow',
                            attrs: isList
                                ? { v: '2', name: 'menu_options' }
                                : { v: '9', name: 'mixed' },
                        },
                    ],
                },
            ],
        },
    ];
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

async function sendFallback(sock, chatId, { image, fallbackText, quoted }) {
    if (image && Buffer.isBuffer(image)) {
        return sock.sendMessage(chatId, { image, caption: fallbackText }, { quoted });
    }
    return sock.sendMessage(chatId, { text: fallbackText }, { quoted });
}

/**
 * Send NativeFlow quick reply / CTA buttons with automatic fallback.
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
        return sendFallback(sock, chatId, { image, fallbackText, quoted });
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
        const expiration = getExpiration(quoted);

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
                            contextInfo: expiration ? { expiration } : {},
                            nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
                                buttons: nativeButtons,
                                messageParamsJson: '',
                            }),
                        }),
                    },
                },
            },
            { userJid: sock.user?.id, quoted }
        );

        await sock.relayMessage(chatId, msg.message, {
            messageId: msg.key.id,
            additionalNodes: buildBizNodes(false),
        });
        console.log(`[interactive] sent buttons to ${chatId}`);
        return msg;
    } catch (err) {
        console.warn('[interactive] sendButtons fallback:', err?.message || err);
        return sendFallback(sock, chatId, { image, fallbackText, quoted });
    }
}

/**
 * Send NativeFlow interactive list menu (single_select) + optional quick reply buttons.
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
        return sendFallback(sock, chatId, { image, fallbackText, quoted });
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
        const expiration = getExpiration(quoted);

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
                            contextInfo: expiration ? { expiration } : {},
                            nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
                                buttons: nativeButtons,
                                messageParamsJson: '',
                            }),
                        }),
                    },
                },
            },
            { userJid: sock.user?.id, quoted }
        );

        await sock.relayMessage(chatId, msg.message, {
            messageId: msg.key.id,
            additionalNodes: buildBizNodes(true),
        });
        console.log(`[interactive] sent list to ${chatId}`);
        return msg;
    } catch (err) {
        console.warn('[interactive] sendInteractiveList fallback:', err?.message || err);
        return sendFallback(sock, chatId, { image, fallbackText, quoted });
    }
}

module.exports = {
    extractInteractiveId,
    sendButtons,
    sendInteractiveList,
    buildFallbackText,
};
