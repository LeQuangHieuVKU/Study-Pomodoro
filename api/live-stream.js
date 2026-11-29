// ponytail: scrapes YouTube /channel/<id>/live (or /streams when ?q= is given) with no API key;
// upgrade to YouTube Data API v3 (eventType=live) if YouTube changes page markup or rate-limits.
const CHANNEL_ID_RE = /^UC[a-zA-Z0-9_-]{20,30}$/;
const WATCH_URL_RE = /rel="canonical" href="(https:\/\/www\.youtube\.com\/watch\?v=[a-zA-Z0-9_-]{11})"/;
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
};

function findMatchingLiveStream(html, query) {
  const m = html.match(/var ytInitialData = (\{.+?\});<\/script>/);
  if (!m) return null;
  const raw = m[1];
  const needle = query.toLowerCase();
  const seen = new Set();

  for (const match of raw.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)) {
    const id = match[1];
    if (seen.has(id)) continue;
    seen.add(id);

    const slice = raw.slice(match.index, match.index + 2500);
    const title =
      slice.match(/"text":"([^"]{5,120})"/)?.[1] ||
      slice.match(/"content":"([^"]{5,120})"/)?.[1] ||
      '';
    const isLive = /"style":"LIVE"|"text":"LIVE"|watching/i.test(slice);

    if (isLive && title.toLowerCase().includes(needle)) {
      return `https://www.youtube.com/watch?v=${id}`;
    }
  }
  return null;
}

export default async function handler(req, res) {
  const channel = typeof req.query?.channel === 'string' ? req.query.channel.trim() : '';
  const query = typeof req.query?.q === 'string' ? req.query.q.trim().slice(0, 60) : '';

  if (!CHANNEL_ID_RE.test(channel)) {
    return res.status(400).json({ ok: false, error: 'Invalid channel ID' });
  }

  // Cache on Vercel CDN for 10 min so repeated clicks are instant and never spam YouTube
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    if (query) {
      const streamsRes = await fetch(`https://www.youtube.com/channel/${channel}/streams`, {
        signal: controller.signal,
        headers: HEADERS,
      });
      if (streamsRes.ok) {
        const matchedUrl = findMatchingLiveStream(await streamsRes.text(), query);
        if (matchedUrl) {
          return res.status(200).json({ ok: true, url: matchedUrl });
        }
      }
      // Do not fall back to an unrelated stream on multi-stream channels when a query was requested
      return res.status(200).json({ ok: false });
    }

    const liveRes = await fetch(`https://www.youtube.com/channel/${channel}/live`, {
      signal: controller.signal,
      headers: HEADERS,
    });
    if (!liveRes.ok) {
      return res.status(200).json({ ok: false });
    }

    const html = await liveRes.text();
    const match = html.match(WATCH_URL_RE);
    const isLive = /"isLive":true/.test(html);

    if (match?.[1] && isLive) {
      return res.status(200).json({ ok: true, url: match[1] });
    }
    return res.status(200).json({ ok: false });
  } catch {
    return res.status(200).json({ ok: false });
  } finally {
    clearTimeout(timeout);
  }
}
