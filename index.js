/**
 * imrane.bot 2027 - WhatsApp Bot (Pairing Code Only, No QR)
 * Owner: imrane (+212771095348)
 */
const settings = require('./settings');
const fs = require('fs');
const path = require('path');
const chalk = require('chalk');
const { handleMessages, handleGroupParticipantUpdate, handleStatus } = require('./main');
const { handleAntibotDetection } = require('./commands/antibot');
const PhoneNumber = require('awesome-phonenumber');
const { smsg } = require('./lib/myfunc');
const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    jidDecode,
    jidNormalizedUser,
    makeCacheableSignalKeyStore,
    delay,
    Browsers,
} = require('@whiskeysockets/baileys');
const viewOnce = require('./lib/viewOnce');
const NodeCache = require('node-cache');
const pino = require('pino');
const readline = require('readline');
const { rmSync } = require('fs');
const store = require('./lib/lightweight_store');
const { startHealthServer, setBotState } = require('./lib/healthServer');

// Initialize lightweight store
store.readFromFile();
setInterval(() => store.writeToFile(), settings.storeWriteInterval || 10000);

// Auto-clean tmp folder periodically
function cleanTmpFolder() {
    try {
        const tmpDir = path.join(__dirname, 'tmp');
        if (!fs.existsSync(tmpDir)) return;
        const now = Date.now();
        for (const file of fs.readdirSync(tmpDir)) {
            const full = path.join(tmpDir, file);
            try {
                const stat = fs.statSync(full);
                if (now - stat.mtimeMs > 30 * 60 * 1000) {
                    fs.unlinkSync(full);
                }
            } catch {}
        }
    } catch {}
}
setInterval(cleanTmpFolder, settings.autoCleanIntervalMs || 600000);

// Memory optimization
setInterval(() => {
    if (global.gc) global.gc();
}, 60_000);

setInterval(() => {
    const usedMb = process.memoryUsage().rss / 1024 / 1024;
    if (usedMb > (settings.maxRamMb || 450)) {
        console.log(chalk.yellow(`⚠️ الرام وصلت لـ ${usedMb.toFixed(0)}MB، جاري إعادة التشغيل...`));
        process.exit(1);
    }
}, 30_000);

// Owner & bot identity (Pairing Code ONLY — QR removed permanently)
global.phoneNumber = settings.ownerNumber || '212771095348';
global.botname = settings.botName || 'imrane.bot';
global.themeemoji = '•';

let owner = [global.phoneNumber];
try {
    owner = JSON.parse(fs.readFileSync('./data/owner.json', 'utf8'));
} catch {}

// Interactive readline helper (falls back to settings.ownerNumber on headless servers)
const rl = process.stdin.isTTY ? readline.createInterface({ input: process.stdin, output: process.stdout }) : null;
const question = (text) => {
    if (rl) return new Promise((resolve) => rl.question(text, resolve));
    return Promise.resolve(global.phoneNumber);
};

// Start HTTP Health Monitor Dashboard
startHealthServer(settings.healthPort);

async function startImraneBot() {
    try {
        const { version } = await fetchLatestBaileysVersion();
        const { state, saveCreds } = await useMultiFileAuthState('./session');
        const msgRetryCounterCache = new NodeCache();

        const sock = makeWASocket({
            version,
            logger: pino({ level: 'silent' }),
            printQRInTerminal: false, // QR code completely disabled
            browser: state.creds.me ? Browsers.android('13') : ['Ubuntu', 'Chrome', '20.0.04'],
            auth: {
                creds: state.creds,
                keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'fatal' }).child({ level: 'fatal' })),
            },
            markOnlineOnConnect: true,
            generateHighQualityLinkPreview: true,
            syncFullHistory: false,
            getMessage: async (key) => {
                const jid = jidNormalizedUser(key.remoteJid);
                const msg = await store.loadMessage(jid, key.id);
                return msg?.message || '';
            },
            msgRetryCounterCache,
            defaultQueryTimeoutMs: 60000,
            connectTimeoutMs: 60000,
            keepAliveIntervalMs: 10000,
        });

        sock.ev.on('creds.update', saveCreds);
        store.bind(sock.ev);

        // Message handler
        sock.ev.on('messages.upsert', async (chatUpdate) => {
            try {
                for (const m of chatUpdate.messages) viewOnce.cacheViewOnce(m);
                const mek = chatUpdate.messages[0];
                if (!mek?.message) return;

                mek.message = Object.keys(mek.message)[0] === 'ephemeralMessage'
                    ? mek.message.ephemeralMessage.message
                    : mek.message;

                if (mek.key?.remoteJid === 'status@broadcast') {
                    await handleStatus(sock, chatUpdate);
                    return;
                }

                if (!sock.public && !mek.key.fromMe && chatUpdate.type === 'notify') {
                    const isGroup = mek.key?.remoteJid?.endsWith('@g.us');
                    if (!isGroup) return;
                }

                // Antibot check runs before BAE5 filter
                if (mek.key?.remoteJid?.endsWith('@g.us') && !mek.key.fromMe) {
                    try {
                        await handleAntibotDetection(sock, mek);
                    } catch (abErr) {
                        console.error('[antibot] upsert hook:', abErr?.message || abErr);
                    }
                }

                if (mek.key.id?.startsWith('BAE5') && mek.key.id.length === 16) return;

                if (sock.msgRetryCounterCache) {
                    sock.msgRetryCounterCache.clear();
                }

                try {
                    await handleMessages(sock, chatUpdate, true);
                } catch (err) {
                    console.error('Error in handleMessages:', err);
                    if (mek.key?.remoteJid) {
                        await sock.sendMessage(mek.key.remoteJid, {
                            text: '❌ وقع خطأ أثناء معالجة الرسالة.',
                        }).catch(() => {});
                    }
                }
            } catch (err) {
                console.error('Error in messages.upsert:', err);
            }
        });

        sock.decodeJid = (jid) => {
            if (!jid) return jid;
            if (/:\d+@/gi.test(jid)) {
                const decode = jidDecode(jid) || {};
                return (decode.user && decode.server && `${decode.user}@${decode.server}`) || jid;
            }
            return jid;
        };

        sock.ev.on('contacts.update', (update) => {
            for (const contact of update) {
                const id = sock.decodeJid(contact.id);
                if (store && store.contacts) store.contacts[id] = { id, name: contact.notify };
            }
        });

        sock.getName = (jid, withoutContact = false) => {
            const id = sock.decodeJid(jid);
            withoutContact = sock.withoutContact || withoutContact;
            let v;
            if (id.endsWith('@g.us')) {
                return new Promise(async (resolve) => {
                    v = store.contacts[id] || {};
                    if (!(v.name || v.subject)) v = (await sock.groupMetadata(id).catch(() => ({}))) || {};
                    resolve(v.name || v.subject || PhoneNumber('+' + id.replace('@s.whatsapp.net', '')).getNumber('international'));
                });
            }
            v = id === '0@s.whatsapp.net'
                ? { id, name: 'WhatsApp' }
                : id === sock.decodeJid(sock.user?.id || '')
                    ? sock.user
                    : (store.contacts[id] || {});
            return (withoutContact ? '' : v.name) || v.subject || v.verifiedName || PhoneNumber('+' + jid.replace('@s.whatsapp.net', '')).getNumber('international');
        };

        sock.public = settings.commandMode !== 'private';
        sock.serializeM = (m) => smsg(sock, m, store);

        // PAIRING CODE ONLY (QR completely removed)
        if (!sock.authState.creds.registered) {
            let inputPhone = global.phoneNumber;
            if (rl) {
                const typed = await question(
                    chalk.cyanBright(`\n🔐 [imrane.bot] دخل رقم الواتساب ديالك (Enter = +${global.phoneNumber}): `)
                );
                if (typed && typed.trim()) inputPhone = typed.trim();
            }

            const cleanPhone = String(inputPhone).replace(/[^0-9]/g, '');
            if (!PhoneNumber('+' + cleanPhone).isValid()) {
                console.log(chalk.red(`❌ الرقم غير صحيح: ${cleanPhone}. استعمل رقم دولي صحيح بحال 212771095348`));
                process.exit(1);
            }

            setBotState('pairing', { phone: cleanPhone });

            setTimeout(async () => {
                try {
                    let code = await sock.requestPairingCode(cleanPhone);
                    code = code?.match(/.{1,4}/g)?.join('-') || code;
                    console.log('\n' + chalk.black(chalk.bgGreenBright(`  PAIRING CODE: ${code}  `)));
                    console.log(chalk.yellow([
                        '',
                        'How to link WhatsApp:',
                        '1. Open WhatsApp',
                        '2. Settings > Linked Devices > Link a Device',
                        '3. Tap "Link with phone number instead"',
                        `4. Enter code: ${code}`,
                        '',
                    ].join('\n')));
                    setBotState('pairing', { phone: cleanPhone, pairingCode: code });
                } catch (error) {
                    console.error(chalk.red('[ERROR] Failed to request pairing code:'), error?.message || error);
                    setBotState('error', { lastError: String(error?.message || error) });
                }
            }, 3000);
        }

        // Connection updates
        sock.ev.on('connection.update', async (s) => {
            const { connection, lastDisconnect } = s;

            if (connection === 'connecting') {
                console.log(chalk.yellow('[INFO] Connecting to WhatsApp (Pairing Code Mode)...'));
                setBotState('connecting');
            }

            if (connection === 'open') {
                setBotState('connected', { user: sock.user?.id || '' });
                console.log(chalk.cyan('\n< ================================================== >'));
                console.log(chalk.bold.green(`  [BOT]   ${settings.botName} v${settings.version}`));
                console.log(chalk.magenta(`  [OWNER] ${settings.botOwner} (+${owner.join(', +')})`));
                console.log(chalk.magenta(`  [AUTH]  Pairing Code ONLY (No QR)`));
                console.log(chalk.green(`  [STATE] Connected and ready!`));
                console.log(chalk.cyan('< ================================================== >\n'));

                try {
                    const botNumber = sock.user.id.split(':')[0] + '@s.whatsapp.net';
                    await sock.sendMessage(botNumber, {
                        text: [
                            `✅ *${settings.botName} متصل بنجاح!*`,
                            ``,
                            `• *النسخة:* ${settings.version}`,
                            `• *المطور:* ${settings.botOwner} (+${settings.ownerNumber})`,
                            `• *الربط:* Pairing Code فقط`,
                            `• *الوقت:* ${new Date().toLocaleString('en-GB', { timeZone: settings.timezone })}`,
                            ``,
                            `كتب *.menu* باش تفتح القائمة التفاعلية 🚀`,
                        ].join('\n'),
                    });
                } catch (error) {
                    console.error('Error sending connection message:', error?.message || error);
                }
            }

            if (connection === 'close') {
                const statusCode = lastDisconnect?.error?.output?.statusCode;
                const errMsg = String(lastDisconnect?.error?.message || lastDisconnect?.error || '');
                const isLoggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;
                const isConflict =
                    statusCode === DisconnectReason.connectionReplaced ||
                    statusCode === 440 ||
                    /conflict|replaced/i.test(errMsg);
                const shouldReconnect = !isLoggedOut && !isConflict;

                console.log(chalk.red(`Connection closed (${statusCode || 'unknown'}): ${errMsg}`));
                setBotState('disconnected', { statusCode, lastError: errMsg });

                if (isConflict) {
                    console.log(chalk.yellow('⚠️ كاين جهاز ولا نسخة أخرى داخلة بنفس السيشن. وقفها وعاود شغل البوت.'));
                    return;
                }

                if (isLoggedOut) {
                    try {
                        rmSync('./session', { recursive: true, force: true });
                        console.log(chalk.yellow('🧹 تم مسح session القديمة. عاود شغل البوت باش تاخد Pairing Code جديد.'));
                    } catch {}
                    return;
                }

                if (shouldReconnect) {
                    console.log(chalk.yellow('🔄 جاري إعادة الاتصال بعد 5 ثواني...'));
                    await delay(5000);
                    startImraneBot();
                }
            }
        });

        // Anticall handler
        const antiCallNotified = new Set();
        sock.ev.on('call', async (calls) => {
            try {
                const { readState: readAnticallState } = require('./commands/anticall');
                const acState = readAnticallState();
                if (!acState.enabled) return;

                for (const call of calls) {
                    const callerJid = call.from || call.peerJid || call.chatId;
                    if (!callerJid) continue;
                    try {
                        if (typeof sock.rejectCall === 'function' && call.id) {
                            await sock.rejectCall(call.id, callerJid);
                        } else if (typeof sock.sendCallOfferAck === 'function' && call.id) {
                            await sock.sendCallOfferAck(call.id, callerJid, 'reject');
                        }
                    } catch {}

                    if (!antiCallNotified.has(callerJid)) {
                        antiCallNotified.add(callerJid);
                        setTimeout(() => antiCallNotified.delete(callerJid), 60000);
                        await sock.sendMessage(callerJid, {
                            text: `📵 نظام منع المكالمات مفعل فـ *${settings.botName}*. تم رفض المكالمة وحظر الرقم.`,
                        }).catch(() => {});
                    }

                    setTimeout(async () => {
                        try { await sock.updateBlockStatus(callerJid, 'block'); } catch {}
                    }, 800);
                }
            } catch {}
        });

        sock.ev.on('group-participants.update', async (update) => {
            await handleGroupParticipantUpdate(sock, update);
        });

        sock.ev.on('status.update', async (status) => {
            await handleStatus(sock, status);
        });

        sock.ev.on('messages.reaction', async (status) => {
            await handleStatus(sock, status);
        });

        return sock;
    } catch (error) {
        console.error('Error in startImraneBot:', error);
        await delay(5000);
        startImraneBot();
    }
}

startImraneBot().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (err) => {
    console.error('Unhandled Rejection:', err);
});