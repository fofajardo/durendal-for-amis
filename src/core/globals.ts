/**
 * Global storage accessors, XHook response helpers, and stylesheet injection utilities.
 */

import { StorageKeys } from "./storage_keys.js";
import type { XhookResponse } from "xhook";
import { MAGIC_KEY, IS_WEB_EXTENSION } from "./config.js";

export const staticData: Record<string, any> = {};

const extStorageCache: Record<string, any> =
  typeof window !== "undefined" && window.__DURENDAL_STORAGE_CACHE__
    ? { ...window.__DURENDAL_STORAGE_CACHE__ }
    : {};

/**
 * Resolves the active storage key prefix based on runtime mode and user identity.
 *
 * @returns Key prefix string (e.g., `<userId>_` or `MAGIC_KEY`).
 */
function getPrefix() {
  if (IS_WEB_EXTENSION) {
    const userId = getStorageItemRaw(StorageKeys.USER_ID);
    if (userId) {
      return `${userId}_`;
    }
    const authUser = getStorageItemRaw(StorageKeys.AUTH_USER_V2);
    if (authUser) {
      try {
        const parsed = isString(authUser) ? JSON.parse(authUser) : authUser;
        if (parsed?.user?.id) {
          return `${parsed.user.id}_`;
        }
      } catch (e) {
        // ignore parse error
      }
    }
    return "";
  }
  return MAGIC_KEY;
}

/**
 * Reads a raw value directly from extension storage cache or `localStorage`.
 *
 * @param aKey - Unprefixed storage key.
 * @returns Stored value or `null` if unavailable.
 */
function getStorageItemRaw(aKey: string) {
  if (IS_WEB_EXTENSION) {
    return extStorageCache[aKey] ?? null;
  }
  try {
    return localStorage.getItem(MAGIC_KEY + aKey);
  } catch (e) {
    console.error(e);
    return null;
  }
}

/**
 * Type guard checking whether a value is a primitive string or `String` object.
 *
 * @param value - Value to inspect.
 * @returns `true` if `value` is a string.
 */
export function isString(value: unknown): value is string {
  return typeof value === "string" || value instanceof String;
}

/**
 * Retrieves a value from static data or persisted storage, applying JSON parsing
 * and scheduled-feature normalization when applicable.
 *
 * @param aKey - Storage key to look up.
 * @param aStringify - When `true`, ensures the returned value is a JSON string.
 * @param aVerbose - When `true`, logs lookup diagnostics to the console.
 * @returns Retrieved value, or `null` if not found.
 */
export function getVal(
  aKey: string,
  aStringify: boolean = false,
  aVerbose: boolean = true
): any {
  let value = null;
  // Case 1: Highest priority is given to static data.
  if (aKey in staticData) {
    if (aVerbose) {
      console.log("[OUT_VAL: STATIC ] Returning for:", aKey);
    }
    value = staticData[aKey];
    // Case 2: Persisted storage data.
  } else {
    const prefix = getPrefix();
    const finalKey = prefix + aKey;
    if (IS_WEB_EXTENSION) {
      if (finalKey in extStorageCache) {
        value = extStorageCache[finalKey];
      } else if (aKey in extStorageCache) {
        value = extStorageCache[aKey];
      }
    } else {
      try {
        value = localStorage.getItem(finalKey);
      } catch (e) {
        console.error(e);
      }
    }
    if (value !== null && value !== undefined) {
      if (aVerbose) {
        console.log("[OUT_VAL: PERSIST] Returning for:", aKey);
      }
      // This is almost always a string.
      if (!aStringify && isString(value)) {
        try {
          value = JSON.parse(value);
        } catch (e) {
          // Can't be converted.
        }
      }
    }
  }

  if (value !== null && value !== undefined) {
    // Special case.
    if (
      aKey.includes("scheduled-features") ||
      aKey === "scheduledFeatureEnabledV2"
    ) {
      if (isString(value)) {
        value = JSON.parse(value);
      }
      if (value && !value.activeTerm) {
        let activeTerm = getValSilent(StorageKeys.GET_ACTIVE_TERM)?.[
          "active_term"
        ];
        if (activeTerm) {
          value.activeTerm = activeTerm;
        }
      }
      if (value && !value.isEnabled) {
        if (value.nextSchedule) {
          value.isEnabled = structuredClone(value.nextSchedule);
          value.nextSchedule = null;
        } else {
          value.nextSchedule = getValSilent(StorageKeys.SCHEDULE_INFO_V2);
          if (value.nextSchedule) {
            value.nextSchedule.term_id ??= value.activeTerm?.term_id;
          }
        }
      }
    }
    // To stringify or not to stringify.
    if (aStringify && !isString(value)) {
      value = JSON.stringify(value);
    }
  } else {
    value = null;
    if (aVerbose) {
      console.error("[OUT_VAL: BAIL] Unknown payload for:", aKey);
    }
  }
  return value;
}

/**
 * Retrieves a value from storage without logging diagnostics.
 *
 * @param aKey - Storage key to look up.
 * @param aStringify - When `true`, ensures the returned value is a JSON string.
 * @returns Retrieved value, or `null` if not found.
 */
export function getValSilent(aKey: string, aStringify: boolean = false): any {
  return getVal(aKey, aStringify, false);
}

/**
 * Persists a value under the active prefixed key in extension storage or `localStorage`.
 *
 * @param aKey - Storage key.
 * @param aValue - Value to store.
 */
export function setVal(aKey: string, aValue: any): void {
  const prefix = getPrefix();
  const finalKey = prefix + aKey;
  console.log("[IN_VAL : PERSIST] Payload:", aKey);
  if (IS_WEB_EXTENSION) {
    if (!(finalKey in extStorageCache)) {
      console.warn("                   [NEW ENTRY]");
    }
    extStorageCache[finalKey] = aValue;
    window.postMessage(
      {
        type: "DURENDAL_STORAGE_SET",
        items: { [finalKey]: aValue },
      },
      "*"
    );
  } else {
    if (!(finalKey in localStorage)) {
      console.warn("                   [NEW ENTRY]");
    }
    try {
      localStorage.setItem(finalKey, aValue);
    } catch (e) {
      console.error(e);
    }
  }
}

/**
 * Returns all stored entries with both their raw and prefix-stripped keys.
 *
 * @returns Array of `{ rawKey, key, value }` objects.
 */
export function getAllEntries() {
  const prefix = getPrefix();
  const entries = [];

  if (IS_WEB_EXTENSION) {
    for (const [key, value] of Object.entries(extStorageCache)) {
      let displayKey = key;
      if (prefix && key.startsWith(prefix)) {
        displayKey = key.substring(prefix.length);
      }
      entries.push({
        rawKey: key,
        key: displayKey,
        value: value,
      });
    }
  } else {
    for (let i = 0; i < localStorage.length; i++) {
      const rawKey = localStorage.key(i);
      if (!rawKey) {
        continue;
      }
      let displayKey = rawKey;
      if (prefix && rawKey.startsWith(prefix)) {
        displayKey = rawKey.substring(prefix.length);
      } else if (MAGIC_KEY && rawKey.startsWith(MAGIC_KEY)) {
        displayKey = rawKey.substring(MAGIC_KEY.length);
      }
      let value = null;
      try {
        value = localStorage.getItem(rawKey);
      } catch (e) {
        console.error(e);
      }
      entries.push({
        rawKey: rawKey,
        key: displayKey,
        value: value,
      });
    }
  }

  return entries;
}

/**
 * Removes both the prefixed and unprefixed forms of a key from storage.
 *
 * @param aKey - Storage key to delete.
 */
export function removeVal(aKey: string): void {
  const prefix = getPrefix();
  const finalKey = prefix + aKey;
  if (IS_WEB_EXTENSION) {
    delete extStorageCache[finalKey];
    delete extStorageCache[aKey];
    window.postMessage(
      {
        type: "DURENDAL_STORAGE_REMOVE",
        keys: [finalKey, aKey],
      },
      "*"
    );
  } else {
    try {
      localStorage.removeItem(finalKey);
      localStorage.removeItem(aKey);
    } catch (e) {
      console.error(e);
    }
  }
}

/**
 * Clears all entries from extension storage cache or `localStorage`.
 */
export function clearAllStorage() {
  if (IS_WEB_EXTENSION) {
    for (const k of Object.keys(extStorageCache)) {
      delete extStorageCache[k];
    }
    window.postMessage(
      {
        type: "DURENDAL_STORAGE_CLEAR",
      },
      "*"
    );
  } else {
    try {
      localStorage.clear();
    } catch (e) {
      console.error(e);
    }
  }
}

/**
 * Substitutes an XHook response body with a cached value from storage and sets status 200.
 *
 * @param aResponse - XHook response object to mutate.
 * @param aKey - Storage key holding the replacement payload.
 * @param aActualUrl - Optional original request URL for logging.
 */
export function subst(
  aResponse: XhookResponse,
  aKey: string,
  aActualUrl: string | null = null
): void {
  console.log("[FIND            ] Substitute for:", aKey);
  if (aActualUrl) {
    console.log("                                  ", aActualUrl);
  }
  let value = getVal(aKey, true);
  if (value) {
    aResponse.text = value;
    aResponse.status = 200;
  }
}

/**
 * Persists an intercepted XHook response payload under its URL, skipping excluded endpoints.
 *
 * @param aResponse - XHook response object containing `data`.
 * @param aUrl - Request URL used as the storage key.
 */
export function persist(aResponse: XhookResponse, aUrl: string): void {
  if (
    aUrl.includes("psgc.gitlab.io") ||
    aUrl.includes("/api/students/generate-form-5")
  ) {
    return;
  }
  setVal(aUrl, aResponse.data);
}

/**
 * Injects a `<style>` element with the given CSS string into the document.
 *
 * @param aString - Raw CSS text to inject.
 */
export function addStyleSheet(aString: string): void {
  let newNode = document.createElement("style");
  newNode.textContent = aString;
  let targetInsertion =
    document.getElementsByTagName("head")[0] ||
    document.body ||
    document.documentElement;
  targetInsertion.appendChild(newNode);
}
