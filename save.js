// Fonction Netlify : enregistre data.json dans le dépôt GitHub (le site se redéploie ensuite tout seul).
// Variables d'environnement requises : ADMIN_CODE, GITHUB_TOKEN, GITHUB_REPO (« propriétaire/dépôt »).
// Facultatives : GITHUB_BRANCH (défaut « main »), DATA_PATH (défaut « data.json »).
const crypto = require('crypto');
const json = (statusCode, obj) => ({ statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });
const same = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const isArr = (v, max) => Array.isArray(v) && v.length <= max && v.every(o => o && typeof o === 'object' && !Array.isArray(o));

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'POST uniquement' });
  let b;
  try { b = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { error: 'JSON invalide' }); }
  const { ADMIN_CODE, GITHUB_TOKEN, GITHUB_REPO } = process.env;
  if (!ADMIN_CODE) return json(500, { error: 'ADMIN_CODE non configuré' });
  if (!same(b.code, ADMIN_CODE)) {
    await new Promise(r => setTimeout(r, 900)); // freine les essais en série
    return json(401, { error: 'Code incorrect' });
  }
  const live = !!(GITHUB_TOKEN && GITHUB_REPO);
  if (b.action === 'check') return json(200, { ok: true, live });
  if (b.action !== 'save') return json(400, { error: 'Action inconnue' });
  if (!live) return json(500, { error: 'GITHUB_TOKEN ou GITHUB_REPO non configuré' });

  const d = b.data;
  if (!d || !isArr(d.verdicts, 300) || !isArr(d.articles, 500) || !isArr(d.avis, 300)) return json(400, { error: 'Données invalides' });
  const content = JSON.stringify({ verdicts: d.verdicts, articles: d.articles, avis: d.avis }, null, 2);
  if (content.length > 300000) return json(413, { error: 'Données trop volumineuses' });

  const branch = process.env.GITHUB_BRANCH || 'main';
  const path = process.env.DATA_PATH || 'data.json';
  const api = `https://api.github.com/repos/${GITHUB_REPO}/contents/${path}`;
  const H = { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'sixieme-division', 'X-GitHub-Api-Version': '2022-11-28' };
  try {
    let sha;
    const g = await fetch(`${api}?ref=${encodeURIComponent(branch)}`, { headers: H });
    if (g.ok) sha = (await g.json()).sha;
    else if (g.status !== 404) return json(502, { error: `Lecture GitHub impossible (${g.status})` });
    const who = String(b.name || 'un haut gradé').replace(/[\r\n]+/g, ' ').slice(0, 40);
    const put = await fetch(api, {
      method: 'PUT',
      headers: { ...H, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Mise à jour du registre par ${who}`, content: Buffer.from(content).toString('base64'), sha, branch }),
    });
    if (!put.ok) return json(502, { error: `Écriture GitHub impossible (${put.status})` });
    return json(200, { ok: true });
  } catch (e) {
    return json(502, { error: 'Erreur réseau vers GitHub' });
  }
};
