import { useCallback, useEffect, useState } from 'react';
import type { HeroLanguage } from '../i18n/heroLang';

const TRANSLATE_CACHE_KEY = 'hero_hs_auto_translate_cache_v1';
const MAX_CACHE_ENTRIES = 320;
const REQUEST_TIMEOUT_MS = 3500;
const MAX_CHUNK_CHARS = 420;

interface CachedTranslationEntry {
  t: string; // translated text, or '__SAME__' when source == target
  src?: string;
  ts: number;
}

const memoryCache = new Map<string, CachedTranslationEntry>();
const inFlightRequests = new Map<string, Promise<CachedTranslationEntry | null>>();
let cacheLoaded = false;

function ensureCacheLoaded(): void {
  if (cacheLoaded || typeof localStorage === 'undefined') return;
  cacheLoaded = true;
  try {
    const raw = localStorage.getItem(TRANSLATE_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, CachedTranslationEntry>;
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        if (v && typeof v.t === 'string') {
          memoryCache.set(k, v);
        }
      }
    }
  } catch {
    // ignore corrupt cache
  }
}

function persistCache(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (memoryCache.size > MAX_CACHE_ENTRIES) {
      const sorted = Array.from(memoryCache.entries()).sort((a, b) => a[1].ts - b[1].ts);
      const removeCount = memoryCache.size - MAX_CACHE_ENTRIES;
      for (let i = 0; i < removeCount; i += 1) {
        memoryCache.delete(sorted[i][0]);
      }
    }
    const obj: Record<string, CachedTranslationEntry> = {};
    memoryCache.forEach((v, k) => {
      obj[k] = v;
    });
    localStorage.setItem(TRANSLATE_CACHE_KEY, JSON.stringify(obj));
  } catch {
    // ignore storage quota errors
  }
}

function hashTextKey(targetLang: string, text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${targetLang}:${text.length}:${(h >>> 0).toString(36)}`;
}

export type DetectedScriptLang = 'ko' | 'ja' | 'zh-CN' | 'ru' | 'latin' | 'unknown';

export function detectTextScript(text: string): DetectedScriptLang {
  const cleaned = text.replace(/https?:\/\/\S+|`[^`]+`|\[[^\]]+\]/g, '').trim();
  if (!cleaned) return 'unknown';

  const hangulCount = (cleaned.match(/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/g) || []).length;
  const kanaCount = (cleaned.match(/[\u3040-\u309F\u30A0-\u30FF]/g) || []).length;
  const cjkCount = (cleaned.match(/[\u4E00-\u9FFF]/g) || []).length;
  const cyrillicCount = (cleaned.match(/[\u0400-\u04FF]/g) || []).length;
  const latinCount = (cleaned.match(/[A-Za-z\u00C0-\u024F]/g) || []).length;

  if (hangulCount >= 2 || (hangulCount >= 1 && hangulCount >= latinCount)) return 'ko';
  if (kanaCount >= 2 || (kanaCount >= 1 && cjkCount >= 1)) return 'ja';
  if (cyrillicCount >= 2) return 'ru';
  if (cjkCount >= 2 && kanaCount === 0) return 'zh-CN';
  if (latinCount >= 2) return 'latin';
  return 'unknown';
}

function isLikelyAlreadyEnglish(text: string): boolean {
  const hasNonAsciiLatin = /[\u00C0-\u024F\u00BF\u00A1]/.test(text);
  if (hasNonAsciiLatin) return false;
  // Common English words heuristic to skip redundant API calls for EN readers reading EN text
  const lower = ` ${text.toLowerCase()} `;
  const enHints = [
    ' the ', ' and ', ' for ', ' with ', ' you ', ' your ', ' this ', ' that ',
    ' are ', ' is ', ' in ', ' on ', ' to ', ' of ', ' from ', ' welcome ',
    ' guide ', ' deck ', ' card ', ' cards ', ' guild ', ' win ', ' battle ',
    ' free ', ' pack ', ' packs ', ' gold ', ' turn ', ' hero ', ' mode ',
  ];
  let hits = 0;
  for (const w of enHints) {
    if (lower.includes(w)) hits += 1;
    if (hits >= 2) return true;
  }
  return false;
}

export function needsAutoTranslation(text: string, targetLang: HeroLanguage): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 2) return false;
  const script = detectTextScript(trimmed);
  if (script === 'unknown') return false;

  if (script === 'ko') return targetLang !== 'ko';
  if (script === 'ja') return targetLang !== 'ja';
  if (script === 'ru') return targetLang !== 'ru';
  if (script === 'zh-CN') return targetLang !== 'zh-CN' && targetLang !== 'zh-TW';

  // Latin script
  if (targetLang === 'ko' || targetLang === 'ja' || targetLang === 'zh-CN' || targetLang === 'zh-TW' || targetLang === 'ru') {
    return true;
  }
  if (targetLang === 'en' && isLikelyAlreadyEnglish(trimmed)) {
    return false;
  }
  return true;
}

function mapTargetLangForApi(lang: HeroLanguage): string {
  if (lang === 'zh-CN') return 'zh-CN';
  if (lang === 'zh-TW') return 'zh-TW';
  return lang;
}

function mapSourceHintForMyMemory(script: DetectedScriptLang): string {
  if (script === 'ko') return 'ko';
  if (script === 'ja') return 'ja';
  if (script === 'zh-CN') return 'zh-CN';
  if (script === 'ru') return 'ru';
  return 'autodetect';
}

function splitIntoChunks(text: string, maxChars = MAX_CHUNK_CHARS): string[] {
  if (text.length <= maxChars) return [text];
  const lines = text.split('\n');
  const chunks: string[] = [];
  let current = '';

  for (const line of lines) {
    if (line.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      // Split long line at sentence/space boundaries
      let rest = line;
      while (rest.length > maxChars) {
        let cut = rest.lastIndexOf('. ', maxChars);
        if (cut < maxChars * 0.4) cut = rest.lastIndexOf(' ', maxChars);
        if (cut < maxChars * 0.3) cut = maxChars;
        chunks.push(rest.slice(0, cut + 1));
        rest = rest.slice(cut + 1);
      }
      if (rest) current = rest;
      continue;
    }

    const candidate = current ? `${current}\n${line}` : line;
    if (candidate.length > maxChars) {
      chunks.push(current);
      current = line;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function fetchWithTimeout(url: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function translateChunkMyMemory(
  chunk: string,
  srcHint: string,
  targetApiLang: string,
): Promise<{ text: string; detectedSource?: string } | null> {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent(srcHint)}|${encodeURIComponent(targetApiLang)}`;
  const resp = await fetchWithTimeout(url);
  if (!resp.ok) return null;
  const json = (await resp.json()) as {
    responseStatus?: number;
    responseData?: { translatedText?: string; detectedLanguage?: string };
  };
  if (json.responseStatus !== 200 || !json.responseData?.translatedText) return null;
  const translated = json.responseData.translatedText;
  if (/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(translated)) return null;
  return {
    text: translated,
    detectedSource: json.responseData.detectedLanguage,
  };
}

async function translateChunkGoogle(
  chunk: string,
  targetApiLang: string,
): Promise<{ text: string; detectedSource?: string } | null> {
  const url = `https://translate.googleapis.com/translate_a/single?client=dict-chrome-ex&sl=auto&tl=${encodeURIComponent(targetApiLang)}&dt=t&q=${encodeURIComponent(chunk)}`;
  const resp = await fetchWithTimeout(url);
  if (!resp.ok) return null;
  const data = (await resp.json()) as unknown[];
  if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
  const segments = (data[0] as Array<Array<string>>)
    .map((seg) => (Array.isArray(seg) ? seg[0] : ''))
    .filter(Boolean);
  if (segments.length === 0) return null;
  const detectedSource = typeof data[2] === 'string' ? data[2] : undefined;
  return { text: segments.join(''), detectedSource };
}

export async function translateText(
  rawText: string,
  targetLang: HeroLanguage,
): Promise<{ translatedText: string; isTranslated: boolean; detectedSource?: string }> {
  const text = rawText.trim();
  if (!needsAutoTranslation(text, targetLang)) {
    return { translatedText: rawText, isTranslated: false };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { translatedText: rawText, isTranslated: false };
  }

  ensureCacheLoaded();
  const cacheKey = hashTextKey(targetLang, text);
  const cached = memoryCache.get(cacheKey);
  if (cached) {
    if (cached.t === '__SAME__') {
      return { translatedText: rawText, isTranslated: false, detectedSource: cached.src };
    }
    return { translatedText: cached.t, isTranslated: true, detectedSource: cached.src };
  }

  let pending = inFlightRequests.get(cacheKey);
  if (!pending) {
    pending = (async (): Promise<CachedTranslationEntry | null> => {
      const script = detectTextScript(text);
      const srcHint = mapSourceHintForMyMemory(script);
      const targetApi = mapTargetLangForApi(targetLang);
      const chunks = splitIntoChunks(text);

      const translatedChunks: string[] = [];
      let detectedSource: string | undefined;

      for (const chunk of chunks) {
        let out: { text: string; detectedSource?: string } | null = null;
        try {
          out = await translateChunkMyMemory(chunk, srcHint, targetApi);
        } catch {
          out = null;
        }
        if (!out) {
          try {
            out = await translateChunkGoogle(chunk, targetApi);
          } catch {
            out = null;
          }
        }
        if (!out) {
          return null;
        }
        if (!detectedSource && out.detectedSource) {
          detectedSource = out.detectedSource;
        }
        translatedChunks.push(out.text);
      }

      const joined = translatedChunks.join('\n').trim();
      const normSrc = (detectedSource || '').toLowerCase().split('-')[0];
      const normTgt = targetLang.toLowerCase().split('-')[0];
      if (!joined || joined.toLowerCase() === text.toLowerCase() || (normSrc && normSrc === normTgt)) {
        const entry: CachedTranslationEntry = { t: '__SAME__', src: detectedSource, ts: Date.now() };
        memoryCache.set(cacheKey, entry);
        persistCache();
        return entry;
      }

      const entry: CachedTranslationEntry = { t: joined, src: detectedSource, ts: Date.now() };
      memoryCache.set(cacheKey, entry);
      persistCache();
      return entry;
    })();
    inFlightRequests.set(cacheKey, pending);
  }

  try {
    const result = await pending;
    if (!result || result.t === '__SAME__') {
      return { translatedText: rawText, isTranslated: false, detectedSource: result?.src };
    }
    return { translatedText: result.t, isTranslated: true, detectedSource: result.src };
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}

export interface TranslateUiLabels {
  showOriginal: string;
  showTranslation: string;
  autoTranslated: string;
  translating: string;
}

const LABELS_BY_LANG: Record<HeroLanguage, TranslateUiLabels> = {
  ko: {
    showOriginal: '원문보기',
    showTranslation: '번역보기',
    autoTranslated: '자동 번역',
    translating: '번역 중...',
  },
  en: {
    showOriginal: 'Show Original',
    showTranslation: 'Show Translation',
    autoTranslated: 'Auto-translated',
    translating: 'Translating...',
  },
  ja: {
    showOriginal: '原文を見る',
    showTranslation: '翻訳を見る',
    autoTranslated: '自動翻訳',
    translating: '翻訳中...',
  },
  'zh-CN': {
    showOriginal: '查看原文',
    showTranslation: '查看译文',
    autoTranslated: '自动翻译',
    translating: '翻译中...',
  },
  'zh-TW': {
    showOriginal: '查看原文',
    showTranslation: '查看譯文',
    autoTranslated: '自動翻譯',
    translating: '翻譯中...',
  },
  es: {
    showOriginal: 'Ver original',
    showTranslation: 'Ver traducción',
    autoTranslated: 'Traducido',
    translating: 'Traduciendo...',
  },
  fr: {
    showOriginal: 'Voir l’original',
    showTranslation: 'Voir la traduction',
    autoTranslated: 'Traduit',
    translating: 'Traduction...',
  },
  de: {
    showOriginal: 'Original anzeigen',
    showTranslation: 'Übersetzung anzeigen',
    autoTranslated: 'Übersetzt',
    translating: 'Übersetze...',
  },
  pt: {
    showOriginal: 'Ver original',
    showTranslation: 'Ver tradução',
    autoTranslated: 'Traduzido',
    translating: 'Traduzindo...',
  },
  ru: {
    showOriginal: 'Оригинал',
    showTranslation: 'Перевод',
    autoTranslated: 'Переведено',
    translating: 'Перевод...',
  },
};

export function getTranslateUiLabels(lang: HeroLanguage): TranslateUiLabels {
  return LABELS_BY_LANG[lang] || LABELS_BY_LANG.en;
}

export function useAutoTranslatedText(
  text: string,
  targetLang: HeroLanguage,
  enabled = true,
): {
  displayText: string;
  originalText: string;
  translatedText: string | null;
  isTranslated: boolean;
  isTranslating: boolean;
  showOriginal: boolean;
  toggleOriginal: () => void;
  labels: TranslateUiLabels;
} {
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  useEffect(() => {
    setShowOriginal(false);
    setTranslatedText(null);
    if (!enabled || !text || !needsAutoTranslation(text, targetLang)) {
      setIsTranslating(false);
      return;
    }

    let cancelled = false;
    setIsTranslating(true);
    void translateText(text, targetLang).then((res) => {
      if (cancelled) return;
      setIsTranslating(false);
      if (res.isTranslated) {
        setTranslatedText(res.translatedText);
      } else {
        setTranslatedText(null);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [text, targetLang, enabled]);

  const toggleOriginal = useCallback(() => {
    setShowOriginal((prev) => !prev);
  }, []);

  const isTranslated = Boolean(translatedText && translatedText !== text);
  const displayText = isTranslated && !showOriginal ? translatedText! : text;

  return {
    displayText,
    originalText: text,
    translatedText,
    isTranslated,
    isTranslating,
    showOriginal,
    toggleOriginal,
    labels: getTranslateUiLabels(targetLang),
  };
}
