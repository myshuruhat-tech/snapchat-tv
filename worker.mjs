// Snapchat public Spotlight reader for TV. Reads only public pages (no login).
const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const USER_RE = /^[A-Za-z0-9._-]{1,40}$/;
const ID_RE = /^[A-Za-z0-9_-]{8,300}$/;

const decode = (s) => String(s).replace(/&quot;/g, '"').replace(/&#0*39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const attr = (tag, name) => { const m = String(tag).match(new RegExp('\\b' + name + '=["\']([^"\']*)["\']', 'i')); return m ? m[1] : ''; };
const strip = (s) => String(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export function pickMeta(html, prop) {
  const re = new RegExp('<meta\\b[^>]*(?:property|name)=["\']' + prop.replace(/[:.]/g, '\\$&') + '["\'][^>]*>', 'i');
  const m = html.match(re);
  return m ? decode(attr(m[0], 'content')) : '';
}

export function parseProfile(html, user) {
  const desc = pickMeta(html, 'description') || pickMeta(html, 'og:description');
  const subscribers = ((desc.match(/\|\s*([\d.,]+\s*[kKmM]?)\s*Subscribers/) || [])[1] || '').trim();
  const bio = (desc.split('|')[2] || '').trim();
  const name = pickMeta(html, 'og:title').replace(/\s+on Snapchat$/i, '') || user;
  const items = [];
  const seen = new Set();
  const re = /\/@([A-Za-z0-9._-]+)\/spotlight\/([A-Za-z0-9_-]{8,300})/g;
  let m;
  while ((m = re.exec(html)) && items.length < 60) {
    if (m[1].toLowerCase() !== user.toLowerCase() || seen.has(m[2])) continue;
    seen.add(m[2]);
    const start = html.lastIndexOf('<a', m.index);
    const end = html.indexOf('>', m.index);
    const close = html.indexOf('</a>', m.index);
    const tag = start >= 0 && end > start ? html.slice(start, end + 1) : '';
    const inner = end >= 0 && close > end ? html.slice(end + 1, close) : '';
    const label = decode(attr(tag, 'aria-label') || attr(inner, 'alt') || strip(inner));
    const st = label.match(/([\d][\d.,]*\s*[kKmM]?)\s+(\d+)\s+(\d+)\s*$/);
    items.push({
      id: m[2],
      thumb: 'https://www.snapchat.com/@' + user + '/spotlight/' + m[2] + '/preview/square.jpeg',
      caption: (st ? label.slice(0, st.index) : label).replace(/\s+/g, ' ').trim(),
      views: st ? st[1].trim() : '',
      comments: st ? st[2] : '',
      shares: st ? st[3] : '',
    });
  }
  if (!items.length) return { error: 'no_spotlight', name, subscribers, bio };
  return { name, subscribers, bio, items };
}

export function parseSpotlight(html) {
  const video = pickMeta(html, 'og:video:secure_url') || pickMeta(html, 'og:video');
  const title = pickMeta(html, 'og:title');
  if (!video) return { error: 'no_video' };
  return {
    video,
    image: pickMeta(html, 'og:image'),
    stats: title.split('|')[0].trim(),
    posted: ((title.match(/Posted ([^|]+)/) || [])[1] || '').trim(),
    width: +pickMeta(html, 'og:video:width') || 0,
    height: +pickMeta(html, 'og:video:height') || 0,
  };
}

async function snap(path) {
  const r = await fetch('https://www.snapchat.com' + path, {
    headers: { 'user-agent': UA, 'accept': 'text/html', 'accept-language': 'en-US,en;q=0.9' },
    cf: { cacheTtl: 300, cacheEverything: true },
  });
  if (!r.ok) throw new Error('snapchat_' + r.status);
  return r.text();
}

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=120' },
});

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    try {
      if (u.pathname === '/api/profile') {
        const user = (u.searchParams.get('u') || '').replace(/^@/, '');
        if (!USER_RE.test(user)) return json({ error: 'bad_user' }, 400);
        return json(parseProfile(await snap('/add/' + encodeURIComponent(user)), user));
      }
      if (u.pathname === '/api/spotlight') {
        const user = (u.searchParams.get('u') || '').replace(/^@/, '');
        const id = u.searchParams.get('id') || '';
        if (!USER_RE.test(user) || !ID_RE.test(id)) return json({ error: 'bad_input' }, 400);
        return json(parseSpotlight(await snap('/@' + encodeURIComponent(user) + '/spotlight/' + encodeURIComponent(id))));
      }
    } catch (e) {
      return json({ error: String((e && e.message) || e) }, 502);
    }
    return env.ASSETS.fetch(req);
  },
};
