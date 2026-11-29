import { Preferences } from '@capacitor/preferences';

export const YOUTUBE_URL_STORAGE_KEY = 'study_pomodoro_yt_url';
export const YOUTUBE_TITLE_STORAGE_KEY = 'study_pomodoro_yt_title';

export interface YouTubePreset {
  id: string;
  name: string;
  url: string;
  title: string;
  channelId?: string;
  streamQuery?: string;
  autoResolve?: boolean;
}

export const YOUTUBE_PRESETS: YouTubePreset[] = [
  {
    id: 'stream-lofi-girl',
    name: 'Lofi Girl Radio',
    url: 'https://www.youtube.com/watch?v=rFZHOHl-L8A',
    title: 'Lofi Girl – lofi hip hop radio 📚 beats to relax/study to',
    channelId: 'UCSJ4gkVC6NrvII8umztf0Ow',
    streamQuery: 'beats to relax/study to',
    autoResolve: true,
  },
  {
    id: 'stream-synthwave',
    name: 'Synthwave Radio',
    url: 'https://www.youtube.com/watch?v=4xDzrJKXOOY',
    title: 'Lofi Girl – synthwave radio 🌌 beats to chill/game to',
    channelId: 'UCSJ4gkVC6NrvII8umztf0Ow',
    streamQuery: 'synthwave radio',
    autoResolve: true,
  },
  {
    id: 'stream-chillhop',
    name: 'Chillhop Radio',
    url: 'https://www.youtube.com/watch?v=5yx6BWlEVcY',
    title: 'Chillhop – jazzy & lofi hip hop beats (24/7 Live)',
    channelId: 'UCOxqgCwgOqC2lMqC5PYz_Dg',
    autoResolve: true,
  },
  {
    id: 'stream-piano-focus',
    name: 'Piano Focus Radio',
    url: 'https://www.youtube.com/watch?v=w9S5ID3nfOc',
    title: 'Beautiful Piano Music Radio – Studying & Focus (24/7 Live)',
    channelId: 'UCjzHeG1KWoonmf9d5KBvSiw',
    autoResolve: true,
  },
  {
    id: 'stream-coffee-lofi',
    name: 'Coffee Shop Radio',
    url: 'https://www.youtube.com/watch?v=uWzSqdcfPZw',
    title: 'STEEZYASFUCK – lofi hip hop radio (24/7 Live)',
    channelId: 'UCsIg9WMfxjZZvwROleiVsQg',
    autoResolve: true,
  },
];

const resolvedStreamCache = new Map<string, string>();

/**
 * Resolve the current active live watch URL for a channel via /api/live-stream,
 * falling back transparently to the preset's static live URL on local dev / offline / error.
 */
export const resolveLiveStreamUrl = async (preset: YouTubePreset): Promise<string> => {
  if (!preset.autoResolve || !preset.channelId) return preset.url;
  const cached = resolvedStreamCache.get(preset.id);
  if (cached) return cached;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = controller ? window.setTimeout(() => controller.abort(), 3500) : null;

  try {
    const params = new URLSearchParams({ channel: preset.channelId });
    if (preset.streamQuery) params.set('q', preset.streamQuery);
    const res = await fetch(`/api/live-stream?${params.toString()}`, {
      signal: controller?.signal,
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && typeof data.url === 'string' && isValidYouTubeUrl(data.url)) {
        resolvedStreamCache.set(preset.id, data.url);
        return data.url;
      }
    }
  } catch {
    // Fallback to static preset URL
  } finally {
    if (timeout) clearTimeout(timeout);
  }

  return preset.url;
};

export const isValidYouTubeUrl = (url: string): boolean => {
  if (!url) return false;
  return /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+$/i.test(url.trim());
};

export const getShortUrlFallback = (url: string): string => {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace(/^\//, '');
      return id ? `youtu.be/${id}` : url;
    }
    const v = parsed.searchParams.get('v');
    return v ? `Video: ${v}` : url;
  } catch {
    return url.length > 32 ? `${url.substring(0, 30)}...` : url;
  }
};

export const fetchYouTubeTitle = async (url: string): Promise<string> => {
  if (!url) return '';

  // 1. Check presets first
  const matchedPreset = YOUTUBE_PRESETS.find(
    (p) => p.url === url || (url.includes('jfKfPfyJRdk') && p.url.includes('jfKfPfyJRdk'))
  );
  if (matchedPreset?.title) {
    return matchedPreset.title;
  }

  // 2. Official YouTube oEmbed API
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
    const res = await fetch(oembedUrl);
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data.title === 'string' && data.title.trim()) {
        return data.title.trim();
      }
    }
  } catch {
    // fallback
  }

  // 3. Fallback noembed API
  try {
    const noembedUrl = `https://noembed.com/embed?url=${encodeURIComponent(url)}`;
    const res = await fetch(noembedUrl);
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data.title === 'string' && data.title.trim()) {
        return data.title.trim();
      }
    }
  } catch {
    // fallback
  }

  return getShortUrlFallback(url);
};
