import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";

// SecureStore has a per-value size limit on Android. Supabase auth sessions can
// exceed it, so split values into small UTF-8-safe chunks and keep a tiny index.
const STORAGE_CHUNK_SIZE = 1800;
const STORAGE_INDEX_PREFIX = "__source_stays_chunks_v1__:";

function utf8Bytes(value: string) {
  let bytes = 0;
  for (const char of value) {
    const point = char.codePointAt(0) || 0;
    bytes += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
  }
  return bytes;
}

function splitUtf8(value: string, maxBytes: number) {
  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;
  for (const char of value) {
    const size = utf8Bytes(char);
    if (current && currentBytes + size > maxBytes) {
      chunks.push(current);
      current = "";
      currentBytes = 0;
    }
    current += char;
    currentBytes += size;
  }
  if (current || chunks.length === 0) chunks.push(current);
  return chunks;
}

const secureStorage = {
  async getItem(key: string) {
    const stored = await SecureStore.getItemAsync(key);
    if (stored === null || !stored.startsWith(STORAGE_INDEX_PREFIX)) return stored;
    const count = Number(stored.slice(STORAGE_INDEX_PREFIX.length));
    if (!Number.isSafeInteger(count) || count < 1 || count > 100) return null;
    const chunks = await Promise.all(
      Array.from({ length: count }, (_, index) => SecureStore.getItemAsync(`${key}.chunk.${index}`))
    );
    if (chunks.some(chunk => chunk === null)) return null;
    return chunks.join("");
  },
  async setItem(key: string, value: string) {
    const previous = await SecureStore.getItemAsync(key);
    const previousCount = previous?.startsWith(STORAGE_INDEX_PREFIX)
      ? Number(previous.slice(STORAGE_INDEX_PREFIX.length))
      : 0;
    const chunks = splitUtf8(value, STORAGE_CHUNK_SIZE);
    await Promise.all(chunks.map((chunk, index) =>
      SecureStore.setItemAsync(`${key}.chunk.${index}`, chunk)
    ));
    await SecureStore.setItemAsync(key, STORAGE_INDEX_PREFIX + chunks.length);
    if (Number.isSafeInteger(previousCount) && previousCount > chunks.length && previousCount <= 100) {
      await Promise.all(Array.from({ length: previousCount - chunks.length }, (_, index) =>
        SecureStore.deleteItemAsync(`${key}.chunk.${chunks.length + index}`)
      ));
    }
  },
  async removeItem(key: string) {
    const stored = await SecureStore.getItemAsync(key);
    const count = stored?.startsWith(STORAGE_INDEX_PREFIX)
      ? Number(stored.slice(STORAGE_INDEX_PREFIX.length))
      : 0;
    await SecureStore.deleteItemAsync(key);
    if (Number.isSafeInteger(count) && count > 0 && count <= 100) {
      await Promise.all(Array.from({ length: count }, (_, index) =>
        SecureStore.deleteItemAsync(`${key}.chunk.${index}`)
      ));
    }
  },
};

// The mobile app must use the MAIN WEBSITE production Supabase project only.
const MAIN_WEBSITE_PROJECT_REF = "mrvckkzwhuoylxlycaim";
const MAIN_WEBSITE_SUPABASE_URL = `https://${MAIN_WEBSITE_PROJECT_REF}.supabase.co`;

const configuredUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

export type SupabaseConfigurationStatus =
  | "ready"
  | "missing_url"
  | "wrong_project"
  | "missing_publishable_key";

export const supabaseConfigurationStatus: SupabaseConfigurationStatus =
  !configuredUrl
    ? "missing_url"
    : configuredUrl !== MAIN_WEBSITE_SUPABASE_URL
      ? "wrong_project"
      : !supabaseKey
        ? "missing_publishable_key"
        : "ready";

export const supabaseConfigurationMessage: Record<SupabaseConfigurationStatus, string> = {
  ready: "Connected to Source Stays production services.",
  missing_url: "The app cannot find EXPO_PUBLIC_SUPABASE_URL. Check mobile/.env and restart Expo.",
  wrong_project: "The configured Supabase URL is not the approved Source Stays production project. The connection was blocked.",
  missing_publishable_key: "The production URL is set, but EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing. Check mobile/.env and restart Expo.",
};

export const isMainWebsiteSupabaseConfigured = supabaseConfigurationStatus === "ready";
export const isSupabaseConfigured = isMainWebsiteSupabaseConfigured;

export const supabase = isMainWebsiteSupabaseConfigured
  ? createClient(MAIN_WEBSITE_SUPABASE_URL, supabaseKey!, {
      auth: {
        storage: secureStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

if (__DEV__ && supabaseConfigurationStatus !== "ready") {
  console.warn("[Source Stays] Supabase is not connected:", supabaseConfigurationMessage[supabaseConfigurationStatus]);
}
