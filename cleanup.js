/**
 * imrane.bot 2027 - Clean temporary files safely
 */
const fs = require('fs');
const path = require('path');

const targetDirs = ['tmp', 'temp'];
let removed = 0;

for (const dir of targetDirs) {
    const fullDir = path.join(__dirname, dir);
    if (!fs.existsSync(fullDir)) continue;
    for (const file of fs.readdirSync(fullDir)) {
        const fullPath = path.join(fullDir, file);
        try {
            fs.rmSync(fullPath, { recursive: true, force: true });
            removed++;
        } catch {}
    }
}

console.log(`✅ [imrane.bot] تم تنظيف ${removed} ملف مؤقت.`);
