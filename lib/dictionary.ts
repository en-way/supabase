export interface DictEntry {
  word: string;
  phonetic?: string;
  pos?: string; // Optional standalone POS tag
  definition: string; // Primary Chinese definition (merged with base for pure inflections)
  ownDefinition?: string; // Distinct lexicalized definition for inflected words (e.g. funding, found)
  baseWord?: string; // Morphological lemma / base word if derived
  basePhonetic?: string; // Lemma IPA phonetic
  baseDefinition?: string; // Lemma full Chinese definition
  morphLabel?: string; // Human-readable inflection relation (e.g. 过去式和过去分词)
  audioUrl?: string; // Default audio (US)
  usAudioUrl?: string; // US pronunciation audio
  ukAudioUrl?: string; // UK pronunciation audio
  isOnline?: boolean;
  isErrorFallback?: boolean;
  isNotFound?: boolean;
}

export interface FormattedDefinitionLine {
  pos?: string;
  meaning: string;
}

const NICHE_DOMAIN_TAG_RE =
  /\[(?:计|计算机|医|医学|外科|内科|解剖|生化|药|法|法律|化|化学|化工|无化|有化|机|机械|机械学|电|电子|电学|电脑|电讯|建|建筑学|数|数学|物|物理学|天|天文学|地|地理|地质|地物|矿|矿业|矿物|冶|冶金|农|农学|林|植|植物|植物学|动|动物|生物|生物学|生理|生态|菌|虫|昆|昆虫|鱼|鸟|鸟类|航|航海|航空|船|造船|铁路|军|军事|体|体育|乐|音乐|心|心理|哲|宗教|神学|宗|经|经管|财|金融|会计|统计|印刷|摄影|纺|戏|戏剧|网球|高尔夫|棒球|冰球|赛马)\]/g;

const POS_LOOKAHEAD_STR =
  "(?:vt\\.&vi|vi\\.&vt|v\\.&n|n\\.&v|adj\\.&adv|n|v|vt|vi|a|ad|r|adj|adv|prep|conj|pron|art|num|int|interj|aux|modal|pl|abbr|prefix|suffix)\\.";

const POS_SPLIT_RE = new RegExp(
  `(?:^|(?<=[\\s;；,，\\u4e00-\\u9fff]))(${POS_LOOKAHEAD_STR})(?=\\s|$|[\\u4e00-\\u9fff\\[（(])`,
  "gi"
);

const DOMAIN_SEGMENT_RE = new RegExp(
  `${NICHE_DOMAIN_TAG_RE.source}[^;；]*?(?=\\s+${POS_LOOKAHEAD_STR}|[;；]|$)`,
  "gi"
);

const TRAILING_ORPHAN_POS_RE = new RegExp(`(?:^|\\s)${POS_LOOKAHEAD_STR}$`, "i");

function normalizePosTag(rawPos: string): string {
  const lower = rawPos.toLowerCase();
  if (lower === "a.") return "adj.";
  if (lower === "ad." || lower === "r.") return "adv.";
  if (lower === "int.") return "interj.";
  return lower;
}

function cleanAndSplitSingleDefinition(rawSegment: string): FormattedDefinitionLine[] {
  const cleaned = rawSegment
    .replace(/\\r\\n|\\r|\\n/g, " ")
    .replace(/[\r\n]+/g, " ")
    .replace(/<<([^>]+)>>/g, "《$1》")
    .replace(/<([^>]{1,14})>/g, "（$1）")
    .replace(/\s+/g, " ")
    .replace(/\s*[（(]原形[:：]\s*[a-zA-Z-]+[）)]\s*$/g, "")
    .trim();

  if (!cleaned) return [];

  let filtered = cleaned
    .replace(DOMAIN_SEGMENT_RE, "")
    .replace(/[;；,\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  filtered = filtered
    .replace(TRAILING_ORPHAN_POS_RE, "")
    .replace(/[;；,\s]+$/g, "")
    .trim();

  const source = filtered || cleaned;

  const matches = Array.from(source.matchAll(POS_SPLIT_RE));
  if (matches.length === 0) {
    return [{ meaning: source }];
  }

  const lines: FormattedDefinitionLine[] = [];
  const firstIdx = matches[0].index ?? 0;
  const leading = source.slice(0, firstIdx).replace(/[;；\s]+$/g, "").trim();
  if (leading) {
    lines.push({ meaning: leading });
  }

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const pos = normalizePosTag(m[1]);
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? source.length) : source.length;
    const meaning = source.slice(start, end).replace(/^[;；,\s]+|[;；,\s]+$/g, "").trim();
    if (meaning) {
      lines.push({ pos, meaning });
    }
  }

  return lines.length > 0 ? lines : [{ meaning: source }];
}

const MAX_PARSED_DEF_CACHE = 320;
const parsedDefinitionCache = new Map<string, FormattedDefinitionLine[]>();

/**
 * Clean offline dictionary strings and split by POS markers or compound word parts.
 */
export function parseFormattedDefinition(raw: string): FormattedDefinitionLine[] {
  if (!raw || !raw.trim()) return [];

  const cached = parsedDefinitionCache.get(raw);
  if (cached) {
    parsedDefinitionCache.delete(raw);
    parsedDefinitionCache.set(raw, cached);
    return cached;
  }

  let result: FormattedDefinitionLine[] | null = null;

  if (raw.includes("\n")) {
    const rawLines = raw
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsedMulti: FormattedDefinitionLine[] = [];
    for (const line of rawLines) {
      const colonMatch = line.match(/^([a-zA-Z-]+)\s*[：:]\s*(.+)$/);
      if (colonMatch) {
        const partWord = colonMatch[1];
        const partLines = cleanAndSplitSingleDefinition(colonMatch[2]);
        const joinedMeaning = partLines
          .map((pl) => (pl.pos ? `${pl.pos} ${pl.meaning}` : pl.meaning))
          .join("；");
        if (joinedMeaning) {
          parsedMulti.push({ pos: partWord, meaning: joinedMeaning });
        }
      } else {
        parsedMulti.push(...cleanAndSplitSingleDefinition(line));
      }
    }
    if (parsedMulti.length > 0) result = parsedMulti;
  }

  const finalResult = result || cleanAndSplitSingleDefinition(raw);
  if (parsedDefinitionCache.size >= MAX_PARSED_DEF_CACHE) {
    const oldest = parsedDefinitionCache.keys().next().value;
    if (oldest !== undefined) parsedDefinitionCache.delete(oldest);
  }
  parsedDefinitionCache.set(raw, finalResult);
  return finalResult;
}

export type RawDictValue =
  | string
  | { d: string; b?: string; p?: string; pos?: string; m?: string };

export function parseRawItem(
  raw: RawDictValue
): { d: string; b?: string; p?: string; pos?: string; m?: string } {
  if (typeof raw === "string") {
    return { d: raw };
  }
  return raw;
}

/**
 * Built-in English contractions table: resolved instantaneously before apostrophe stripping
 * so words like "don't", "can't", "won't", "there's" are never mis-parsed as "cant"/"wont"/"theres".
 */
const CONTRACTIONS_MAP: Record<string, { d: string; p?: string }> = {
  "don't": { d: "aux. do not 的缩写（不；不要）", p: "/dəʊnt/" },
  "doesn't": { d: "aux. does not 的缩写（不）", p: "/ˈdʌznt/" },
  "didn't": { d: "aux. did not 的缩写（没有；未）", p: "/ˈdɪdnt/" },
  "can't": { d: "aux. cannot 的缩写（不能；不会）", p: "/kɑːnt/" },
  "cannot": { d: "aux. 不能；无法；不可能", p: "/ˈkænɒt/" },
  "couldn't": { d: "aux. could not 的缩写（不能；不可能）", p: "/ˈkʊdnt/" },
  "won't": { d: "aux. will not 的缩写（将不；不会；不愿）", p: "/wəʊnt/" },
  "wouldn't": { d: "aux. would not 的缩写（不会；不愿）", p: "/ˈwʊdnt/" },
  "shouldn't": { d: "aux. should not 的缩写（不应该）", p: "/ˈʃʊdnt/" },
  "mustn't": { d: "aux. must not 的缩写（禁止；绝不可）", p: "/ˈmʌsnt/" },
  "needn't": { d: "aux. need not 的缩写（不必；不需要）", p: "/ˈniːdnt/" },
  "shan't": { d: "aux. shall not 的缩写（将不；不会）", p: "/ʃɑːnt/" },
  "isn't": { d: "v. is not 的缩写（不是；不在）", p: "/ˈɪznt/" },
  "aren't": { d: "v. are not 的缩写（不是；不在）", p: "/ɑːnt/" },
  "wasn't": { d: "v. was not 的缩写（不是；曾不）", p: "/ˈwɒznt/" },
  "weren't": { d: "v. were not 的缩写（不是；曾不）", p: "/wɜːnt/" },
  "haven't": { d: "aux. have not 的缩写（还没有；未）", p: "/ˈhævnt/" },
  "hasn't": { d: "aux. has not 的缩写（还没有；未）", p: "/ˈhæznt/" },
  "hadn't": { d: "aux. had not 的缩写（当时尚未）", p: "/ˈhædnt/" },
  "ain't": { d: "v. （口）am not / is not / are not / have not 的缩写", p: "/eɪnt/" },
  "i'm": { d: "I am 的缩写（我是）", p: "/aɪm/" },
  "you're": { d: "you are 的缩写（你是；你们是）", p: "/jʊə/" },
  "we're": { d: "we are 的缩写（我们是）", p: "/wɪə/" },
  "they're": { d: "they are 的缩写（他们是；它们是）", p: "/ðeə/" },
  "he's": { d: "he is / he has 的缩写（他是；他已经）", p: "/hiːz/" },
  "she's": { d: "she is / she has 的缩写（她是；她已经）", p: "/ʃiːz/" },
  "it's": { d: "it is / it has 的缩写（它是；它已经）", p: "/ɪts/" },
  "that's": { d: "that is / that has 的缩写（那是；那就是）", p: "/ðæts/" },
  "there's": { d: "there is / there has 的缩写（有；存在）", p: "/ðeəz/" },
  "here's": { d: "here is 的缩写（这里是；给你）", p: "/hɪəz/" },
  "what's": { d: "what is / what has 的缩写（什么是）", p: "/wɒts/" },
  "who's": { d: "who is / who has 的缩写（谁是）", p: "/huːz/" },
  "where's": { d: "where is 的缩写（在哪里）", p: "/weəz/" },
  "when's": { d: "when is 的缩写（什么时候）", p: "/wenz/" },
  "why's": { d: "why is 的缩写（为什么）", p: "/waɪz/" },
  "how's": { d: "how is / how has 的缩写（怎么样）", p: "/haʊz/" },
  "let's": { d: "let us 的缩写（让我们）", p: "/lets/" },
  "i've": { d: "I have 的缩写（我已经）", p: "/aɪv/" },
  "you've": { d: "you have 的缩写（你已经）", p: "/juːv/" },
  "we've": { d: "we have 的缩写（我们已经）", p: "/wiːv/" },
  "they've": { d: "they have 的缩写（他们已经）", p: "/ðeɪv/" },
  "i'll": { d: "I will / I shall 的缩写（我将）", p: "/aɪl/" },
  "you'll": { d: "you will 的缩写（你将）", p: "/juːl/" },
  "he'll": { d: "he will 的缩写（他将）", p: "/hiːl/" },
  "she'll": { d: "she will 的缩写（她将）", p: "/ʃiːl/" },
  "it'll": { d: "it will 的缩写（它将）", p: "/ˈɪtl/" },
  "we'll": { d: "we will 的缩写（我们将）", p: "/wiːl/" },
  "they'll": { d: "they will 的缩写（他们将）", p: "/ðeɪl/" },
  "i'd": { d: "I would / I had 的缩写（我愿意；我曾）", p: "/aɪd/" },
  "you'd": { d: "you would / you had 的缩写（你会；你曾）", p: "/juːd/" },
  "he'd": { d: "he would / he had 的缩写（他会；他曾）", p: "/hiːd/" },
  "she'd": { d: "she would / she had 的缩写（她会；她曾）", p: "/ʃiːd/" },
  "we'd": { d: "we would / we had 的缩写（我们会；我们曾）", p: "/wiːd/" },
  "they'd": { d: "they would / they had 的缩写（他们会；他们曾）", p: "/ðeɪd/" },
  "o'clock": { d: "adv. ……点钟", p: "/əˈklɒk/" },
  "ma'am": { d: "n. 女士；夫人", p: "/mæm/" },
};

const SINGLE_LETTER_COMPOUND_PREFIXES: Record<string, string> = {
  e: "prefix. 电子的；网络的",
  x: "prefix. X 射线的；未知的",
  t: "prefix. T 形的；丁字形的",
  u: "prefix. U 形的；马蹄形的",
};

// Lightweight LRU cache + persistent offline CacheStorage bucket
const MAX_RESOLVED_WORDS = 500;
const MAX_LOADED_PACKS = 10;
const DICT_SHARD_VERSION = "v3";
const DICT_CACHE_NAME = `enway-dict-${DICT_SHARD_VERSION}`;
const LEGACY_DICT_CACHE_NAMES = ["enway-dict-v1", "enway-dict-v2"];
let legacyCacheCleaned = false;

const resolvedWordCache = new Map<string, DictEntry>();
const loadedLetterPacks = new Map<string, Record<string, RawDictValue>>();
const pendingLetterFetches = new Map<string, Promise<Record<string, RawDictValue> | null>>();

export function clearResolvedWordCache(): void {
  resolvedWordCache.clear();
  parsedDefinitionCache.clear();
}

// Listen for cross-module session clear event so local.ts stays decoupled from dictionary.ts bundle
if (typeof window !== "undefined") {
  window.addEventListener("enway_clear_dict_cache", () => {
    clearResolvedWordCache();
  });
}

function hasCacheStorage(): boolean {
  return typeof window !== "undefined" && "caches" in window;
}

function cleanupLegacyDictCache(): void {
  if (legacyCacheCleaned || !hasCacheStorage()) return;
  legacyCacheCleaned = true;
  for (const oldName of LEGACY_DICT_CACHE_NAMES) {
    caches.delete(oldName).catch(() => {});
  }
}

async function readDictPackFromCache(url: string): Promise<Record<string, RawDictValue> | null> {
  if (!hasCacheStorage()) return null;
  cleanupLegacyDictCache();
  try {
    const cache = await caches.open(DICT_CACHE_NAME);
    const cachedRes = await cache.match(url);
    if (!cachedRes || !cachedRes.ok) return null;
    const data: unknown = await cachedRes.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      cache.delete(url).catch(() => {});
      return null;
    }
    return data as Record<string, RawDictValue>;
  } catch {
    try {
      const cache = await caches.open(DICT_CACHE_NAME);
      cache.delete(url).catch(() => {});
    } catch {}
    return null;
  }
}

async function writeDictPackToCache(url: string, data: Record<string, RawDictValue>): Promise<void> {
  if (!hasCacheStorage()) return;
  try {
    const cache = await caches.open(DICT_CACHE_NAME);
    const response = new Response(JSON.stringify(data), {
      headers: { "Content-Type": "application/json" },
    });
    await cache.put(url, response);
  } catch {}
}

export async function clearDictionaryCache(): Promise<void> {
  resolvedWordCache.clear();
  loadedLetterPacks.clear();
  if (hasCacheStorage()) {
    try {
      await caches.delete(DICT_CACHE_NAME);
    } catch {}
  }
}

function putResolvedWord(word: string, entry: DictEntry) {
  if (resolvedWordCache.has(word)) {
    resolvedWordCache.delete(word);
  } else if (resolvedWordCache.size >= MAX_RESOLVED_WORDS) {
    const oldestKey = resolvedWordCache.keys().next().value;
    if (oldestKey !== undefined) resolvedWordCache.delete(oldestKey);
  }
  resolvedWordCache.set(word, entry);
}

function putLoadedPack(char: string, data: Record<string, RawDictValue>) {
  if (loadedLetterPacks.has(char)) {
    loadedLetterPacks.delete(char);
  } else if (loadedLetterPacks.size >= MAX_LOADED_PACKS) {
    const oldestChar = loadedLetterPacks.keys().next().value;
    if (oldestChar !== undefined) loadedLetterPacks.delete(oldestChar);
  }
  loadedLetterPacks.set(char, data);
}

/**
 * Clean and normalize a query string into a canonical English word.
 * Preserves recognized contractions (don't, can't, there's) and cleanly strips possessives (people's -> people).
 */
export function cleanEnglishWord(raw: string): string {
  if (!raw) return "";
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc`]/g, "'")
    .replace(/^[^a-z]+|[^a-z']+$/g, "");

  if (!normalized) return "";

  // 1. Preserve known contractions verbatim (before stripping apostrophes)
  const contractionCandidate = normalized.replace(/[^a-z'-]/g, "");
  if (Object.prototype.hasOwnProperty.call(CONTRACTIONS_MAP, contractionCandidate)) {
    return contractionCandidate;
  }

  // 2. Strip possessive suffixes ('s / trailing ') cleanly so "people's" -> "people", "workers'" -> "workers"
  let stripped = contractionCandidate;
  if (stripped.endsWith("'s")) {
    stripped = stripped.slice(0, -2);
  } else if (stripped.endsWith("'")) {
    stripped = stripped.slice(0, -1);
  }

  return stripped
    .replace(/[^a-z-]/g, "")
    .replace(/^-+|-+$/g, "");
}

/**
 * Generate high-availability audio URLs using Youdao stream service (accessible in China, zero CORS).
 */
export function getAudioUrls(word: string) {
  const clean = cleanEnglishWord(word);
  return {
    us: `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(clean)}&type=2`,
    uk: `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(clean)}&type=1`,
  };
}

/**
 * Cancel any active browser SpeechSynthesis utterance safely.
 */
export function stopSpeechFallback(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {}
}

/**
 * Offline / network-error pronunciation fallback powered by browser Web Speech API.
 * Returns true if utterance was dispatched successfully.
 */
export function speakWordFallback(
  word: string,
  accent: "us" | "uk" = "us",
  onDone?: () => void
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onDone?.();
    return false;
  }
  const clean = cleanEnglishWord(word);
  if (!clean) {
    onDone?.();
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    const targetLang = accent === "uk" ? "en-GB" : "en-US";
    utterance.lang = targetLang;
    utterance.rate = 0.94;
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith("en"));
    if (preferred) {
      utterance.voice = preferred;
    }
    utterance.onend = () => onDone?.();
    utterance.onerror = () => onDone?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onDone?.();
    return false;
  }
}

/**
 * Fetch and cache a letter shard (/dict/{letter}.json):
 * Tier 1: In-memory LRU -> Tier 2: Offline CacheStorage (enway-dict-v3) -> Tier 3: Edge CDN fetch (5s timeout).
 */
export async function loadLetterPack(letter: string): Promise<Record<string, RawDictValue> | null> {
  const char = letter.toLowerCase();
  if (!/^[a-z]$/.test(char)) return null;

  const cached = loadedLetterPacks.get(char);
  if (cached) {
    loadedLetterPacks.delete(char);
    loadedLetterPacks.set(char, cached);
    return cached;
  }

  const pending = pendingLetterFetches.get(char);
  if (pending) {
    return pending;
  }

  const url = `/dict/${char}.json?v=${DICT_SHARD_VERSION}`;
  const task = (async () => {
    try {
      // Tier 2: Offline persistent CacheStorage
      const offlinePack = await readDictPackFromCache(url);
      if (offlinePack) {
        putLoadedPack(char, offlinePack);
        return offlinePack;
      }

      // Tier 3: Edge CDN fetch with 5s timeout cleanly cleared in finally
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(url, {
          cache: "force-cache",
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (ct.includes("text/html")) {
          throw new Error("Unexpected HTML response");
        }

        const data: unknown = await res.json();
        if (!data || typeof data !== "object" || Array.isArray(data)) {
          throw new Error("Invalid dictionary shard format");
        }

        const typedData = data as Record<string, RawDictValue>;
        putLoadedPack(char, typedData);
        writeDictPackToCache(url, typedData).catch(() => {});
        return typedData;
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      console.warn(`[Dict] Failed to load shard ${url}:`, err);
      return null;
    } finally {
      pendingLetterFetches.delete(char);
    }
  })();

  pendingLetterFetches.set(char, task);
  return task;
}

function generateBritishToAmericanCandidates(word: string): string[] {
  const variants = new Set<string>();
  const add = (w: string) => {
    if (w && w !== word) variants.add(w);
  };

  if (word.endsWith("ise") && word.length > 4) add(word.slice(0, -3) + "ize");
  if (word.endsWith("ised") && word.length > 5) {
    add(word.slice(0, -4) + "ized");
    add(word.slice(0, -4) + "ize");
  }
  if (word.endsWith("ising") && word.length > 6) {
    add(word.slice(0, -5) + "izing");
    add(word.slice(0, -5) + "ize");
  }
  if (word.endsWith("ises") && word.length > 5) {
    add(word.slice(0, -4) + "izes");
    add(word.slice(0, -4) + "ize");
  }

  if (word.endsWith("yse") && word.length > 4) add(word.slice(0, -3) + "yze");
  if (word.endsWith("ysed") && word.length > 5) {
    add(word.slice(0, -4) + "yzed");
    add(word.slice(0, -4) + "yze");
  }
  if (word.endsWith("ysing") && word.length > 6) {
    add(word.slice(0, -5) + "yzing");
    add(word.slice(0, -5) + "yze");
  }
  if (word.endsWith("yses") && word.length > 5) {
    add(word.slice(0, -4) + "yzes");
    add(word.slice(0, -4) + "yze");
  }

  if (word.endsWith("our") && word.length > 4) add(word.slice(0, -3) + "or");
  if (word.endsWith("oured") && word.length > 6) {
    add(word.slice(0, -5) + "ored");
    add(word.slice(0, -5) + "or");
  }
  if (word.endsWith("ouring") && word.length > 7) {
    add(word.slice(0, -6) + "oring");
    add(word.slice(0, -6) + "or");
  }
  if (word.endsWith("ours") && word.length > 5) {
    add(word.slice(0, -4) + "ors");
    add(word.slice(0, -4) + "or");
  }

  if (word.endsWith("re") && word.length > 4 && /[bcdfghjklmnpqrstvwxyz]re$/.test(word)) {
    add(word.slice(0, -2) + "er");
  }
  if (word.endsWith("res") && word.length > 5 && /[bcdfghjklmnpqrstvwxyz]res$/.test(word)) {
    add(word.slice(0, -3) + "ers");
    add(word.slice(0, -3) + "er");
  }

  if (word.endsWith("lled") && word.length > 5) {
    add(word.slice(0, -4) + "led");
    add(word.slice(0, -3));
  }
  if (word.endsWith("lling") && word.length > 6) {
    add(word.slice(0, -5) + "ling");
    add(word.slice(0, -4));
  }
  if (word.endsWith("ller") && word.length > 5) {
    add(word.slice(0, -4) + "ler");
    add(word.slice(0, -3));
  }
  if (word.endsWith("llor") && word.length > 5) {
    add(word.slice(0, -4) + "lor");
  }

  if (word.endsWith("ogue") && word.length > 5) add(word.slice(0, -2));
  if (word.includes("ae")) add(word.replace(/ae/g, "e"));
  if (word.includes("oe")) add(word.replace(/oe/g, "e"));

  return Array.from(variants);
}

/**
 * Morphological stemming and British/American spelling fallback candidates
 */
function findStemMatch(
  clean: string,
  dict: Record<string, RawDictValue>
): {
  baseWord: string;
  morphLabel?: string;
  item: { d: string; b?: string; p?: string; pos?: string; m?: string };
} | null {
  const candidates: Array<{ word: string; label?: string }> = [];
  const seen = new Set<string>();
  const push = (w: string, label?: string) => {
    if (w && w !== clean && !seen.has(w)) {
      seen.add(w);
      candidates.push({ word: w, label });
    }
  };

  for (const v of generateBritishToAmericanCandidates(clean)) {
    push(v, "英美拼写变体");
  }

  if (clean.endsWith("ies") && clean.length > 4) push(clean.slice(0, -3) + "y", "复数 / 第三人称单数");
  if (clean.endsWith("es") && clean.length > 3) push(clean.slice(0, -2), "复数 / 第三人称单数");
  if (clean.endsWith("s") && clean.length > 2) push(clean.slice(0, -1), "复数 / 第三人称单数");

  if (clean.endsWith("ied") && clean.length > 4) push(clean.slice(0, -3) + "y", "过去式和过去分词");
  if (clean.endsWith("ed") && clean.length > 3) {
    push(clean.slice(0, -2), "过去式和过去分词");
    push(clean.slice(0, -1), "过去式和过去分词");
    if (clean.length > 4 && clean[clean.length - 3] === clean[clean.length - 4]) {
      push(clean.slice(0, -3), "过去式和过去分词");
    }
  }

  if (clean.endsWith("ing") && clean.length > 4) {
    push(clean.slice(0, -3), "现在分词");
    push(clean.slice(0, -3) + "e", "现在分词");
    if (clean.length > 5 && clean[clean.length - 4] === clean[clean.length - 5]) {
      push(clean.slice(0, -4), "现在分词");
    }
  }

  if (clean.endsWith("ly") && clean.length > 3) {
    push(clean.slice(0, -2), "副词形式");
    if (clean.endsWith("ily") && clean.length > 4) {
      push(clean.slice(0, -3) + "y", "副词形式");
    }
  }

  if (clean.endsWith("est") && clean.length > 4) {
    push(clean.slice(0, -3), "最高级");
    push(clean.slice(0, -2), "最高级");
  }
  if (clean.endsWith("er") && clean.length > 3) {
    push(clean.slice(0, -2), "比较级");
    push(clean.slice(0, -1), "比较级");
  }

  for (const cand of candidates) {
    if (Object.prototype.hasOwnProperty.call(dict, cand.word) && dict[cand.word]) {
      return { baseWord: cand.word, morphLabel: cand.label, item: parseRawItem(dict[cand.word]) };
    }
  }

  return null;
}

function buildEntryWithBase(
  clean: string,
  raw: { d: string; b?: string; p?: string; pos?: string; m?: string },
  baseRaw: { d: string; b?: string; p?: string; pos?: string; m?: string } | null,
  audio: { us: string; uk: string }
): DictEntry | null {
  const ownDef = (raw.d || "").trim();
  const baseDef = (baseRaw?.d || "").trim();
  const primaryDef = ownDef || baseDef;
  if (!primaryDef) return null;

  const hasDistinctOwnDef = Boolean(ownDef && baseDef && ownDef !== baseDef);
  const entry: DictEntry = {
    word: clean,
    phonetic: raw.p || baseRaw?.p,
    pos: raw.pos,
    definition: primaryDef,
    ownDefinition: hasDistinctOwnDef ? ownDef : undefined,
    baseWord: raw.b,
    basePhonetic: baseRaw?.p,
    baseDefinition: baseDef || undefined,
    morphLabel: raw.m,
    audioUrl: audio.us,
    usAudioUrl: audio.us,
    ukAudioUrl: audio.uk,
    isOnline: false,
  };
  putResolvedWord(clean, entry);
  return entry;
}

function resolveWordFromPackSync(
  clean: string,
  pack: Record<string, RawDictValue>,
  audio: { us: string; uk: string }
): DictEntry | null {
  // 1. Direct match
  if (Object.prototype.hasOwnProperty.call(pack, clean) && pack[clean]) {
    const raw = parseRawItem(pack[clean]);
    if (raw.b) {
      const basePack = raw.b[0] === clean[0] ? pack : loadedLetterPacks.get(raw.b[0]);
      if (!basePack) {
        // Cross-letter base shard not loaded yet -> let async lookup load it cleanly
        return null;
      }
      const baseRaw =
        Object.prototype.hasOwnProperty.call(basePack, raw.b) && basePack[raw.b]
          ? parseRawItem(basePack[raw.b])
          : null;
      return buildEntryWithBase(clean, raw, baseRaw, audio);
    }
    return buildEntryWithBase(clean, raw, null, audio);
  }

  // 2. Stem & British/American variant match
  const stem = findStemMatch(clean, pack);
  if (stem) {
    // Follow one hop if stem itself links to a lemma
    if (!stem.item.d && stem.item.b) {
      const targetPack = stem.item.b[0] === clean[0] ? pack : loadedLetterPacks.get(stem.item.b[0]);
      if (!targetPack) return null;
      const baseRaw =
        Object.prototype.hasOwnProperty.call(targetPack, stem.item.b) && targetPack[stem.item.b]
          ? parseRawItem(targetPack[stem.item.b])
          : null;
      if (baseRaw?.d) {
        return buildEntryWithBase(
          clean,
          { d: "", b: stem.item.b, p: stem.item.p, m: stem.morphLabel },
          baseRaw,
          audio
        );
      }
    }
    if (stem.item.d) {
      return buildEntryWithBase(
        clean,
        { d: "", b: stem.baseWord, m: stem.morphLabel },
        stem.item,
        audio
      );
    }
  }

  return null;
}

async function resolveWordFromPackAsync(
  clean: string,
  pack: Record<string, RawDictValue>,
  audio: { us: string; uk: string }
): Promise<DictEntry | null> {
  // 1. Direct match
  if (Object.prototype.hasOwnProperty.call(pack, clean) && pack[clean]) {
    const raw = parseRawItem(pack[clean]);
    if (raw.b) {
      const basePack =
        raw.b[0] === clean[0] ? pack : await loadLetterPack(raw.b[0]);
      const baseRaw =
        basePack && Object.prototype.hasOwnProperty.call(basePack, raw.b) && basePack[raw.b]
          ? parseRawItem(basePack[raw.b])
          : null;
      const entry = buildEntryWithBase(clean, raw, baseRaw, audio);
      if (entry) return entry;
    } else {
      const entry = buildEntryWithBase(clean, raw, null, audio);
      if (entry) return entry;
    }
  }

  // 2. Stem & British/American variant match
  const stem = findStemMatch(clean, pack);
  if (stem) {
    if (!stem.item.d && stem.item.b) {
      const targetPack =
        stem.item.b[0] === clean[0] ? pack : await loadLetterPack(stem.item.b[0]);
      const baseRaw =
        targetPack && Object.prototype.hasOwnProperty.call(targetPack, stem.item.b) && targetPack[stem.item.b]
          ? parseRawItem(targetPack[stem.item.b])
          : null;
      if (baseRaw?.d) {
        return buildEntryWithBase(
          clean,
          { d: "", b: stem.item.b, p: stem.item.p, m: stem.morphLabel },
          baseRaw,
          audio
        );
      }
    }
    if (stem.item.d) {
      return buildEntryWithBase(
        clean,
        { d: "", b: stem.baseWord, m: stem.morphLabel },
        stem.item,
        audio
      );
    }
  }

  return null;
}

function buildContractionEntry(clean: string): DictEntry | null {
  if (!Object.prototype.hasOwnProperty.call(CONTRACTIONS_MAP, clean)) return null;
  const item = CONTRACTIONS_MAP[clean];
  const audio = getAudioUrls(clean);
  const entry: DictEntry = {
    word: clean,
    phonetic: item.p,
    definition: item.d,
    audioUrl: audio.us,
    usAudioUrl: audio.us,
    ukAudioUrl: audio.uk,
    isOnline: false,
  };
  putResolvedWord(clean, entry);
  return entry;
}

function buildCompoundEntry(
  clean: string,
  parts: Array<{ part: string; definition: string }>,
  audio: { us: string; uk: string },
  persistCache = true
): DictEntry {
  const definition = parts.map((p) => `${p.part}：${p.definition}`).join("\n");
  const entry: DictEntry = {
    word: clean,
    definition,
    audioUrl: audio.us,
    usAudioUrl: audio.us,
    ukAudioUrl: audio.uk,
    isOnline: false,
  };
  if (persistCache) {
    putResolvedWord(clean, entry);
  }
  return entry;
}

/**
 * Synchronous offline lookup from contractions table, memory cache, or already loaded letter packs.
 */
export function lookupWord(rawWord: string): DictEntry | null {
  const clean = cleanEnglishWord(rawWord);
  if (!clean || clean.length < 2) return null;

  const cached = resolvedWordCache.get(clean);
  if (cached) {
    resolvedWordCache.delete(clean);
    resolvedWordCache.set(clean, cached);
    return cached;
  }

  const contraction = buildContractionEntry(clean);
  if (contraction) return contraction;

  const audio = getAudioUrls(clean);
  const firstChar = clean[0];
  const pack = loadedLetterPacks.get(firstChar);
  if (pack) {
    loadedLetterPacks.delete(firstChar);
    loadedLetterPacks.set(firstChar, pack);
    const direct = resolveWordFromPackSync(clean, pack, audio);
    if (direct) return direct;
  }

  // Only run synchronous compound fallback when the primary first-letter shard is already loaded,
  // so exact hyphenated entries like "e-commerce" in e.json are never bypassed by sub-word splits.
  if (pack && clean.includes("-")) {
    const rawParts = clean.split("-").filter(Boolean);
    if (rawParts.length >= 2) {
      const resolvedParts: Array<{ part: string; definition: string }> = [];
      for (const sub of rawParts) {
        if (sub.length === 1 && SINGLE_LETTER_COMPOUND_PREFIXES[sub]) {
          resolvedParts.push({ part: sub, definition: SINGLE_LETTER_COMPOUND_PREFIXES[sub] });
          continue;
        }
        if (sub.length < 2) continue;
        const subPack = loadedLetterPacks.get(sub[0]);
        if (!subPack) continue;
        const subEntry = resolveWordFromPackSync(sub, subPack, getAudioUrls(sub));
        if (subEntry) resolvedParts.push({ part: sub, definition: subEntry.definition });
      }
      if (resolvedParts.length === rawParts.length) {
        return buildCompoundEntry(clean, resolvedParts, audio);
      }
    }
  }

  return null;
}

/**
 * Asynchronous High-Speed Sharded Lookup (v3):
 * 1. Checks memory LRU cache & built-in contractions table (0ms).
 * 2. Loads Cloudflare Pages static shard (/dict/{letter}.json?v=v3) from CacheStorage or CDN.
 * 3. Resolves exact word + cross-letter lemma merging, British/American variants, morphological stems,
 *    or hyphenated compounds (including single-letter prefixes like e-commerce / x-ray).
 */
export async function lookupWordAsync(rawWord: string): Promise<DictEntry | null> {
  const clean = cleanEnglishWord(rawWord);
  if (!clean || clean.length < 2) return null;

  // 1. Fast memory cache & contractions check
  const cached = resolvedWordCache.get(clean);
  if (cached) {
    resolvedWordCache.delete(clean);
    resolvedWordCache.set(clean, cached);
    return cached;
  }

  const contraction = buildContractionEntry(clean);
  if (contraction) return contraction;

  // 2. Load letter shard from Cloudflare Pages static CDN / CacheStorage
  const firstChar = clean[0];
  const pack = await loadLetterPack(firstChar);
  const audio = getAudioUrls(clean);

  if (!pack) {
    return {
      word: clean,
      pos: "离线加载中",
      definition: "词典分片加载较慢或当前离线，请检查网络后重试",
      audioUrl: audio.us,
      usAudioUrl: audio.us,
      ukAudioUrl: audio.uk,
      isOnline: false,
      isErrorFallback: true,
    };
  }

  // 3 & 4. Direct match (with cross-letter lemma merging), British/American variant, or stem match
  const resolved = await resolveWordFromPackAsync(clean, pack, audio);
  if (resolved) {
    return resolved;
  }

  // 4.5 Hyphenated compound fallback (e.g. high-volume, self-sliding, e-learning, x-factor)
  // Only run synchronous compound fallback when the primary first-letter shard is already loaded,
  // so exact hyphenated entries like "e-commerce" in e.json are never bypassed by sub-word splits.
  if (pack && clean.includes("-")) {
    const rawParts = clean.split("-").filter(Boolean);
    if (rawParts.length >= 2) {
      let hasFailedShard = false;
      const partResults = await Promise.all(
        rawParts.map(async (sub) => {
          if (sub.length === 1 && SINGLE_LETTER_COMPOUND_PREFIXES[sub]) {
            return { part: sub, definition: SINGLE_LETTER_COMPOUND_PREFIXES[sub] };
          }
          if (sub.length < 2) return null;
          const subPack = await loadLetterPack(sub[0]);
          if (!subPack) {
            hasFailedShard = true;
            return null;
          }
          const subEntry = await resolveWordFromPackAsync(sub, subPack, getAudioUrls(sub));
          return subEntry ? { part: sub, definition: subEntry.definition } : null;
        })
      );
      const validParts = partResults.filter(
        (x): x is { part: string; definition: string } => x !== null
      );
      if (validParts.length > 0) {
        return buildCompoundEntry(clean, validParts, audio, !hasFailedShard);
      }
      if (hasFailedShard) {
        return {
          word: clean,
          pos: "离线加载中",
          definition: "复合词部分分片加载较慢或离线，请检查网络后重试",
          audioUrl: audio.us,
          usAudioUrl: audio.us,
          ukAudioUrl: audio.uk,
          isOnline: false,
          isErrorFallback: true,
        };
      }
    }
  }

  // 5. Explicitly marked not-found placeholder
  const fallbackEntry: DictEntry = {
    word: clean,
    definition: "暂未收录该词释义",
    audioUrl: audio.us,
    usAudioUrl: audio.us,
    ukAudioUrl: audio.uk,
    isOnline: false,
    isNotFound: true,
  };
  putResolvedWord(clean, fallbackEntry);
  return fallbackEntry;
}
