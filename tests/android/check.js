// Drives the page inside the Android app through WebView debugging: sign in, open a case, save a survey.
const assert = require('assert');

(async () => {
  const pages = await (await fetch('http://localhost:9222/json')).json();
  const page = pages.find(p => p.url.startsWith('http://localhost:8000'));
  assert(page, `the app shows ${pages.map(p => p.url)}`);
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0;
  const run = expression => new Promise((resolve, reject) => {
    const turn = ++id;
    const timer = setTimeout(() => reject(new Error(`no answer to: ${expression.slice(0, 80)}`)), 60000);
    const listen = event => {
      const message = JSON.parse(event.data);
      if (message.id !== turn) return;
      clearTimeout(timer);
      socket.removeEventListener('message', listen);
      const { result, exceptionDetails } = message.result;
      if (exceptionDetails) reject(new Error(exceptionDetails.exception.description));
      else resolve(result.value);
    };
    socket.addEventListener('message', listen);
    socket.send(JSON.stringify({
      id: turn, method: 'Runtime.evaluate',
      params: { expression: `(async () => { ${expression} })()`, awaitPromise: true, returnByValue: true }
    }));
  });

  assert.match(await run('return navigator.userAgent'), /DHARTI_NATIVE_APP\/0\.\d+/);
  assert.strictEqual(await run('return typeof window.caseWorkspace.open'), 'function');

  const password = JSON.stringify(process.env.DHARTI_BOOTSTRAP_ADMIN_PASSWORD);
  await run(`
    window.openProposalGateway();
    document.getElementById('pg-login-email').value = 'admin@dharti.local';
    document.getElementById('pg-login-password').value = ${password};
    await window.proposalGateway.loginFromBar();`);
  assert.strictEqual(await run('return window.proposalGateway.currentUser && window.proposalGateway.currentUser.role'), 'ADMIN');
  assert.strictEqual(await run(`return (await fetch('/api/auth/me')).status`), 200, 'the sign-in cookie is not sent');

  const parcels = await run(`await window.caseWorkspace.open('SYN-HWY-KA-001'); return window.caseWorkspace.parcels.length`);
  assert(parcels > 0, 'no parcels were loaded');

  const survey = await run(`
    return await window.caseWorkspace.saveSurvey({
      parcel_code: window.caseWorkspace.parcels[0].parcel_code, possession_observed: 'VACANT', remarks: 'Emulator check'
    });`);
  assert.match(survey, /^Survey sent/);
  const stored = await run(`return (await window.caseWorkspace.request('/api/field-surveys?project_id=SYN-HWY-KA-001')).surveys.find(s => s.remarks === 'Emulator check') !== undefined`);
  assert(stored, 'the survey did not reach the server');
  console.log(`The app signed in, loaded ${parcels} parcels and sent a field survey.`);
  socket.close();
})().catch(error => { console.error(error); process.exit(1); });
