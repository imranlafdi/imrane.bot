const { sendButtons } = require('../lib/interactive');

// Safe arithmetic evaluator (no eval/Function injection)
function safeCalc(expr) {
    const cleaned = String(expr || '')
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/\^/g, '**')
        .replace(/\s+/g, '');

    if (!cleaned || !/^[0-9+\-*/().%]+$/.test(cleaned)) {
        return null;
    }

    // Double-check against consecutive unsafe sequences
    if (/[*]{3,}|[\/]{2,}/.test(cleaned)) {
        return null;
    }

    // Recursive descent parser for + - * / % ** and parentheses
    let pos = 0;
    const peek = () => cleaned[pos];
    const consume = () => cleaned[pos++];

    function parseExpression() {
        let left = parseTerm();
        while (peek() === '+' || peek() === '-') {
            const op = consume();
            const right = parseTerm();
            left = op === '+' ? left + right : left - right;
        }
        return left;
    }

    function parseTerm() {
        let left = parsePower();
        while (peek() === '*' || peek() === '/' || peek() === '%') {
            if (cleaned.slice(pos, pos + 2) === '**') break;
            const op = consume();
            const right = parsePower();
            if (op === '*') left *= right;
            else if (op === '/') {
                if (right === 0) throw new Error('Division by zero');
                left /= right;
            } else {
                left %= right;
            }
        }
        return left;
    }

    function parsePower() {
        let base = parseUnary();
        if (cleaned.slice(pos, pos + 2) === '**') {
            pos += 2;
            const exp = parsePower();
            base = Math.pow(base, exp);
        }
        return base;
    }

    function parseUnary() {
        if (peek() === '-') {
            consume();
            return -parseUnary();
        }
        if (peek() === '+') {
            consume();
            return parseUnary();
        }
        return parsePrimary();
    }

    function parsePrimary() {
        if (peek() === '(') {
            consume();
            const val = parseExpression();
            if (consume() !== ')') throw new Error('Unmatched parenthesis');
            return val;
        }
        const start = pos;
        while (/[0-9.]/.test(peek() || '')) consume();
        const numStr = cleaned.slice(start, pos);
        if (!numStr) throw new Error('Invalid token');
        const num = Number(numStr);
        if (!Number.isFinite(num)) throw new Error('Invalid number');
        return num;
    }

    const result = parseExpression();
    if (pos !== cleaned.length || !Number.isFinite(result)) return null;
    return result;
}

async function calcCommand(sock, chatId, message, expr) {
    if (!expr) {
        return sendButtons(sock, chatId, {
            title: '🧮 آلة حاسبة',
            body: 'الاستعمال: `.calc 25 * 4 + 10`\nمثال: `.calc (100 + 50) / 3`',
            buttons: [
                { id: '.menu', text: '📋 القائمة' },
            ],
            quoted: message,
        });
    }

    try {
        const res = safeCalc(expr);
        if (res === null) {
            return sock.sendMessage(chatId, { text: '❌ عملية غير صحيحة. استعمل غير الأرقام و `+ - * / % ^ ( )`.' }, { quoted: message });
        }
        const formatted = Number.isInteger(res) ? String(res) : String(Number(res.toFixed(6)));
        await sendButtons(sock, chatId, {
            title: '🧮 النتيجة',
            body: `\`${expr}\` = *${formatted}*`,
            buttons: [
                { id: '.menu', text: '📋 القائمة' },
            ],
            quoted: message,
        });
    } catch (err) {
        await sock.sendMessage(chatId, { text: `❌ خطأ: ${err.message}` }, { quoted: message });
    }
}

module.exports = calcCommand;
module.exports.safeCalc = safeCalc;
