const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function walk(dir) {
    let out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '.git') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out = out.concat(walk(full));
        else if (entry.name.endsWith('.js')) out.push(full);
    }
    return out;
}

const files = walk(path.join(__dirname, '..'));
let failed = 0;

for (const file of files) {
    try {
        execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    } catch (err) {
        failed++;
        console.error(`❌ SYNTAX ERROR in ${file}:\n${err.stderr.toString()}`);
    }
}

if (failed > 0) {
    console.error(`\nTotal failed: ${failed} / ${files.length}`);
    process.exit(1);
}
console.log(`✅ All ${files.length} JS files passed syntax check!`);
