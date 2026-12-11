import 'server-only';

// Sign in with Xbox: Microsoft account OAuth, then Xbox Live user and XSTS tokens,
// which carry the player's real gamertag (gtg) and Xbox user ID (xid).
// Base URLs can be overridden so tests run against tests/mocks/xbox.mjs.
const LIVE = process.env.XBOX_LIVE_AUTH_URL || 'https://login.live.com';
const USER = process.env.XBOX_USER_AUTH_URL || 'https://user.auth.xboxlive.com';
const XSTS = process.env.XBOX_XSTS_URL || 'https://xsts.auth.xboxlive.com';
const SCOPE = 'XboxLive.signin';

export type XboxIdentity = { xuid: string; gamertag: string };

export class XboxError extends Error {}

const XERR: Record<string, string> = {
  '2148916233': "That Microsoft account doesn't have an Xbox profile yet. Create one at xbox.com, then try again.",
  '2148916235': "Xbox isn't available in that account's country.",
  '2148916236': 'That Xbox account needs adult verification first.',
  '2148916237': 'That Xbox account needs adult verification first.',
  '2148916238': 'That is a child Xbox account. Rematchr is for players 18 and older.',
};

export function authorizeUrl(redirectUri: string, state: string) {
  const q = new URLSearchParams({
    client_id: process.env.XBOX_CLIENT_ID!,
    response_type: 'code',
    scope: SCOPE,
    redirect_uri: redirectUri,
    state,
    prompt: 'select_account',
  });
  return `${LIVE}/oauth20_authorize.srf?${q}`;
}

async function post(url: string, body: BodyInit, headers: Record<string, string>) {
  const res = await fetch(url, { method: 'POST', body, headers: { Accept: 'application/json', ...headers }, cache: 'no-store' });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try { json = text ? JSON.parse(text) : {}; } catch { /* non-JSON error page */ }
  return { ok: res.ok, status: res.status, json };
}

/** Exchange the OAuth code for the player's verified Xbox gamertag and XUID. */
export async function identityFromCode(code: string, redirectUri: string): Promise<XboxIdentity> {
  const form = new URLSearchParams({
    client_id: process.env.XBOX_CLIENT_ID!,
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    scope: SCOPE,
  });
  if (process.env.XBOX_CLIENT_SECRET) form.set('client_secret', process.env.XBOX_CLIENT_SECRET);
  const tok = await post(`${LIVE}/oauth20_token.srf`, form, { 'Content-Type': 'application/x-www-form-urlencoded' });
  const access = tok.json.access_token;
  if (!tok.ok || typeof access !== 'string') throw new XboxError('Microsoft sign-in failed. Please try again.');

  const user = await post(
    `${USER}/user/authenticate`,
    JSON.stringify({
      Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: `d=${access}` },
      RelyingParty: 'http://auth.xboxlive.com',
      TokenType: 'JWT',
    }),
    { 'Content-Type': 'application/json', 'x-xbl-contract-version': '1' },
  );
  const userToken = user.json.Token;
  if (!user.ok || typeof userToken !== 'string') throw new XboxError('Xbox sign-in failed. Please try again.');

  const xsts = await post(
    `${XSTS}/xsts/authorize`,
    JSON.stringify({
      Properties: { SandboxId: 'RETAIL', UserTokens: [userToken], OptionalDisplayClaims: ['gtg', 'xid'] },
      RelyingParty: 'http://xboxlive.com',
      TokenType: 'JWT',
    }),
    { 'Content-Type': 'application/json', 'x-xbl-contract-version': '1' },
  );
  if (!xsts.ok) throw new XboxError(XERR[String(xsts.json.XErr)] ?? 'Xbox sign-in failed. Please try again.');
  const claims = (xsts.json.DisplayClaims as { xui?: { gtg?: string; xid?: string }[] } | undefined)?.xui?.[0];
  if (!claims?.gtg || !claims?.xid) throw new XboxError("Xbox didn't share a gamertag for that account.");
  return { xuid: String(claims.xid), gamertag: String(claims.gtg) };
}
