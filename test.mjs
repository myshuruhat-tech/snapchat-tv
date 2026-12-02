import { parseProfile, parseSpotlight, pickMeta } from './worker.mjs';
let bad = 0; const eq = (a, b, n) => { if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('FAIL', n, JSON.stringify(a), '!=', JSON.stringify(b)); } };
// synthetic fixtures (shape based on the public pages we inspected; NOT real Snapchat HTML)
const prof = '<head><meta property="og:title" content="NASA on Snapchat"><meta name="description" content="NASA is on Snapchat! (@nasa) | 750.2k Subscribers | Explore the universe &amp; more"></head>' +
 '<a href="/@nasa/spotlight/AAAAAAAAAA1" aria-label="Video by @nasa with Original Sound by nasa 25k 147 166"><img alt="x"></a>' +
 '<a href="/@nasa/spotlight/AAAAAAAAAA1"></a><a href="/@other/spotlight/BBBBBBBBBB2"></a>' +
 '<a href="/@nasa/spotlight/CCCCCCCCCC3"><img alt="Launch of Artemis II by @nasa with original sound 1.2k 10 5"></a>';
const p = parseProfile(prof, 'nasa');
eq(p.name, 'NASA', 'name'); eq(p.subscribers, '750.2k', 'subs'); eq(p.bio, 'Explore the universe & more', 'bio');
eq(p.items.map(i => i.id), ['AAAAAAAAAA1', 'CCCCCCCCCC3'], 'ids');
eq([p.items[0].views, p.items[0].comments, p.items[0].shares], ['25k', '147', '166'], 'stats');
eq(p.items[0].caption, 'Video by @nasa with Original Sound by nasa', 'caption');
eq(p.items[1].views, '1.2k', 'alt stats');
eq(parseProfile('<p>none</p>', 'nasa').error, 'no_spotlight', 'empty');
const s = parseSpotlight('<meta property="og:video" content="https://cf-st.sc-cdn.net/d/x?a=1&amp;b=2"><meta property="og:title" content="1.6K likes, 105 comments, and 55 shares | NASA (@nasa) | Posted Apr 9, 2026 | Spotlight"><meta property="og:video:width" content="540">');
eq(s.video, 'https://cf-st.sc-cdn.net/d/x?a=1&b=2', 'video'); eq(s.posted, 'Apr 9, 2026', 'posted'); eq(s.width, 540, 'w');
eq(parseSpotlight('<p/>').error, 'no_video', 'novideo');
console.log(bad ? bad + ' failed' : 'ALL OK'); process.exit(bad ? 1 : 0);
