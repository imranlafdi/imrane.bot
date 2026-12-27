/**
 * imrane.bot 2027 - Lightweight Health Monitor & Status Dashboard
 * Exposes /health (JSON) and / (modern dark Arabic dashboard)
 */
const http = require('http');
const os = require('os');
const settings = require('../settings');

const botState = {
    status: 'starting',
    phone: settings.ownerNumber,
    user: '',
    pairingCode: null,
    lastError: null,
    updatedAt: new Date().toISOString(),
};

function setBotState(status, extra = {}) {
    botState.status = status;
    Object.assign(botState, extra);
    botState.updatedAt = new Date().toISOString();
}

function getHealthPayload() {
    const mem = process.memoryUsage();
    return {
        bot: settings.botName,
        owner: settings.botOwner,
        ownerNumber: settings.ownerNumber,
        version: settings.version,
        authMode: 'pairing_code_only',
        status: botState.status,
        user: botState.user,
        uptimeSeconds: Math.floor(process.uptime()),
        ramMb: Number((mem.rss / 1024 / 1024).toFixed(1)),
        heapMb: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
        node: process.version,
        platform: `${os.platform()} ${os.arch()}`,
        updatedAt: botState.updatedAt,
    };
}

function renderDashboardHtml(health) {
    const statusColor = health.status === 'connected' ? '#22c55e' : health.status === 'pairing' ? '#f59e0b' : '#38bdf8';
    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${health.bot} — لوحة المراقبة 2027</title>
<style>
  body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#0b1120; color:#e2e8f0; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:20px; }
  .card { background:#111827; border:1px solid #1f2937; border-radius:16px; max-width:520px; width:100%; padding:28px; box-shadow:0 20px 50px rgba(0,0,0,.45); }
  h1 { margin:0 0 6px; font-size:26px; color:#fff; }
  .sub { color:#94a3b8; font-size:14px; margin-bottom:20px; }
  .badge { display:inline-block; padding:5px 12px; border-radius:999px; font-weight:600; font-size:13px; background:${statusColor}22; color:${statusColor}; border:1px solid ${statusColor}55; }
  .grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:20px; }
  .stat { background:#0f172a; border:1px solid #1e293b; border-radius:12px; padding:14px; }
  .label { font-size:12px; color:#94a3b8; }
  .val { font-size:18px; font-weight:700; color:#f8fafc; margin-top:4px; }
  .pair { margin-top:16px; padding:14px; border-radius:12px; background:#1e293b; border:1px dashed #38bdf8; text-align:center; }
  .pair code { font-size:22px; letter-spacing:2px; color:#38bdf8; font-weight:700; }
  footer { margin-top:18px; font-size:12px; color:#64748b; text-align:center; }
</style>
</head>
<body>
  <div class="card">
    <h1>🤖 ${health.bot}</h1>
    <div class="sub">نسخة ${health.version} • المطور: ${health.owner} (+${health.ownerNumber})</div>
    <span class="badge">● الحالة: ${health.status}</span>
    ${botState.pairingCode && health.status === 'pairing' ? `<div class="pair"><div class="label">كود الربط (Pairing Code)</div><code>${botState.pairingCode}</code></div>` : ''}
    <div class="grid">
      <div class="stat"><div class="label">طريقة الربط</div><div class="val">Pairing Code فقط</div></div>
      <div class="stat"><div class="label">مدة التشغيل</div><div class="val">${health.uptimeSeconds}s</div></div>
      <div class="stat"><div class="label">استهلاك RAM</div><div class="val">${health.ramMb} MB</div></div>
      <div class="stat"><div class="label">Node.js</div><div class="val">${health.node}</div></div>
    </div>
    <footer>imrane.bot 2027 • Health Monitor (/health)</footer>
  </div>
</body>
</html>`;
}

let serverStarted = false;

function startHealthServer(port = 3000) {
    if (serverStarted) return null;
    serverStarted = true;

    const server = http.createServer((req, res) => {
        if (req.url === '/health' || req.url === '/api/status') {
            const payload = getHealthPayload();
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(payload, null, 2));
            return;
        }
        const html = renderDashboardHtml(getHealthPayload());
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
    });

    server.on('error', (err) => {
        console.warn('[healthServer] could not bind port:', err?.message || err);
    });

    server.listen(port, () => {
        console.log(`🌐 لوحة المراقبة خدامة على البورت: ${port}`);
    });

    return server;
}

module.exports = {
    startHealthServer,
    setBotState,
    getHealthPayload,
};
