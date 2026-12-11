// Fake Microsoft account + Xbox Live auth servers for tests. The "sign-in page"
// is a form where the test types the gamertag and Xbox user ID to sign in as.
// Gamertag "NoXbox" simulates a Microsoft account without an Xbox profile.
import http from 'node:http';

const PORT = Number(process.env.MOCK_XBOX_PORT || 3198);
const CLIENT_ID = 'test-xbox-client';
const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const dec = (s) => JSON.parse(Buffer.from(s, 'base64url').toString());

function read(req) {
  return new Promise((r) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => r(b)); });
}
function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (req.method === 'GET' && url.pathname === '/') return res.end('ok');

    if (req.method === 'GET' && url.pathname === '/oauth20_authorize.srf') {
      const p = url.searchParams;
      if (p.get('client_id') !== CLIENT_ID || p.get('scope') !== 'XboxLive.signin' || !p.get('state')) {
        res.statusCode = 400; return res.end('bad authorize request');
      }
      res.setHeader('content-type', 'text/html');
      return res.end(`<!doctype html><title>Mock Microsoft sign-in</title><h1>Mock Microsoft sign-in</h1>
        <form method="post" action="/approve">
          <input type="hidden" name="redirect_uri" value="${p.get('redirect_uri')}">
          <input type="hidden" name="state" value="${p.get('state')}">
          <label>Gamertag <input id="gtg" name="gtg"></label>
          <label>XUID <input id="xid" name="xid"></label>
          <button>Accept</button> <button name="cancel" value="1">Cancel</button>
        </form>`);
    }
    if (req.method === 'POST' && url.pathname === '/approve') {
      const f = new URLSearchParams(await read(req));
      const back = new URL(f.get('redirect_uri'));
      back.searchParams.set('state', f.get('state'));
      if (f.get('cancel')) back.searchParams.set('error', 'access_denied');
      else back.searchParams.set('code', enc({ gtg: f.get('gtg'), xid: f.get('xid'), redirect: f.get('redirect_uri') }));
      res.writeHead(302, { location: back.toString() });
      return res.end();
    }
    if (req.method === 'POST' && url.pathname === '/oauth20_token.srf') {
      const f = new URLSearchParams(await read(req));
      let code;
      try { code = dec(f.get('code')); } catch { return json(res, 400, { error: 'invalid_grant' }); }
      if (f.get('client_id') !== CLIENT_ID || f.get('grant_type') !== 'authorization_code' || f.get('redirect_uri') !== code.redirect) {
        return json(res, 400, { error: 'invalid_request' });
      }
      return json(res, 200, { token_type: 'bearer', access_token: `at.${f.get('code')}`, expires_in: 3600, scope: 'XboxLive.signin' });
    }
    if (req.method === 'POST' && url.pathname === '/user/authenticate') {
      const b = JSON.parse(await read(req));
      const t = b?.Properties?.RpsTicket ?? '';
      if (!t.startsWith('d=at.') || b.RelyingParty !== 'http://auth.xboxlive.com') return json(res, 400, {});
      return json(res, 200, { Token: `xbl.${t.slice(5)}`, DisplayClaims: { xui: [{ uhs: '123' }] } });
    }
    if (req.method === 'POST' && url.pathname === '/xsts/authorize') {
      const b = JSON.parse(await read(req));
      const t = b?.Properties?.UserTokens?.[0] ?? '';
      if (!t.startsWith('xbl.') || b.RelyingParty !== 'http://xboxlive.com') return json(res, 400, {});
      const code = dec(t.slice(4));
      if (code.gtg === 'NoXbox') return json(res, 401, { Identity: '0', XErr: 2148916233, Message: '', Redirect: 'https://start.ui.xboxlive.com/AddChildToFamily' });
      const claims = { uhs: '123' };
      if (b.Properties.OptionalDisplayClaims?.includes('gtg')) Object.assign(claims, { gtg: code.gtg, xid: code.xid });
      return json(res, 200, { Token: 'xsts', DisplayClaims: { xui: [claims] } });
    }
    res.statusCode = 404;
    res.end('not found');
  })
  .listen(PORT, () => console.log(`mock xbox on ${PORT}`));
