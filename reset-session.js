/**
 * imrane.bot 2027 - Reset WhatsApp session to get a fresh Pairing Code
 */
const fs = require('fs');
const path = require('path');

const sessionDir = path.join(__dirname, 'session');
if (fs.existsSync(sessionDir)) {
    fs.rmSync(sessionDir, { recursive: true, force: true });
}
fs.mkdirSync(sessionDir, { recursive: true });
console.log('✅ [imrane.bot] تم مسح session القديمة. دابا دير npm start باش تاخد Pairing Code جديد.');
