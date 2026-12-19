/**
 * Boolean feature-flag settings registry backed by persistent storage.
 */

import { getValSilent, setVal, removeVal } from "./globals.js";

export const SettingsKeys = Object.freeze({
  PATCH_STUDENT_TERMS_SEMESTRAL_ONLY: "PATCH_STUDENT_TERMS_SEMESTRAL_ONLY",
  ENLIST_ALWAYS_SHOW_INFO: "ENLIST_ALWAYS_SHOW_INFO",
  IMPROVE_RESPONSIVE_DESIGN: "IMPROVE_RESPONSIVE_DESIGN",
  GWA_INCLUDE_SATISFACTORY_190: "GWA_INCLUDE_SATISFACTORY_190",
  SESSION_EXPIRED_ALERT: "SESSION_EXPIRED_ALERT",
  GRADE_DECIMAL_PLACES: "GRADE_DECIMAL_PLACES",
  GRADE_TRUNCATE_DECIMALS: "GRADE_TRUNCATE_DECIMALS",
  SET_DECIMAL_PLACES: "SET_DECIMAL_PLACES",
});

export const DEFAULT_CONFIG: Record<string, boolean> = {
  [SettingsKeys.PATCH_STUDENT_TERMS_SEMESTRAL_ONLY]: true,
  [SettingsKeys.ENLIST_ALWAYS_SHOW_INFO]: true,
  [SettingsKeys.IMPROVE_RESPONSIVE_DESIGN]: true,
  [SettingsKeys.SESSION_EXPIRED_ALERT]: true,
  [SettingsKeys.GWA_INCLUDE_SATISFACTORY_190]: true,
  [SettingsKeys.GRADE_TRUNCATE_DECIMALS]: true,
};

/**
 * Merges additional default boolean settings into `DEFAULT_CONFIG`.
 *
 * @param defaults - Map of setting keys to default boolean values.
 */
export function registerSettings(defaults: Record<string, boolean>): void {
  Object.assign(DEFAULT_CONFIG, defaults);
}

/**
 * Reads a boolean setting from storage, falling back to `DEFAULT_CONFIG`.
 *
 * @param key - Setting key name.
 * @returns Current boolean value of the setting.
 */
export function getSetting(key: string): boolean {
  const stored = getValSilent("durendal_setting_" + key);
  if (stored !== null && stored !== undefined) {
    if (typeof stored === "boolean") {
      return stored;
    }
    return stored === "true" || stored === true;
  }
  return (DEFAULT_CONFIG as Record<string, boolean>)[key];
}

/**
 * Persists a boolean setting value to storage.
 *
 * @param key - Setting key name.
 * @param value - New boolean value.
 */
export function setSetting(key: string, value: boolean): void {
  setVal("durendal_setting_" + key, JSON.stringify(value));
}

/**
 * Removes a persisted setting from storage so it reverts to its default value.
 *
 * @param key - Setting key name.
 */
export function resetSetting(key: string): void {
  removeVal("durendal_setting_" + key);
}

/**
 * Returns the configured number of decimal places for grade/GWA display (2, 3, or 4).
 */
export function getGradeDecimalPlaces(): number {
  const stored = getValSilent(
    "durendal_setting_" + SettingsKeys.GRADE_DECIMAL_PLACES
  );
  const parsed = Number(stored);
  if (parsed === 2 || parsed === 3 || parsed === 4) {
    return parsed;
  }
  return 3;
}

/**
 * Persists the configured number of decimal places for grade/GWA display (2, 3, or 4).
 */
export function setGradeDecimalPlaces(places: number): void {
  const valid = places === 2 || places === 3 || places === 4 ? places : 3;
  setVal(
    "durendal_setting_" + SettingsKeys.GRADE_DECIMAL_PLACES,
    String(valid)
  );
}

/**
 * Returns the configured number of decimal places for SET results display (2, 3, or 4).
 */
export function getSetDecimalPlaces(): number {
  const stored = getValSilent(
    "durendal_setting_" + SettingsKeys.SET_DECIMAL_PLACES
  );
  const parsed = Number(stored);
  if (parsed === 2 || parsed === 3 || parsed === 4) {
    return parsed;
  }
  return 2;
}

/**
 * Persists the configured number of decimal places for SET results display (2, 3, or 4).
 */
export function setSetDecimalPlaces(places: number): void {
  const valid = places === 2 || places === 3 || places === 4 ? places : 2;
  setVal("durendal_setting_" + SettingsKeys.SET_DECIMAL_PLACES, String(valid));
}

/**
 * Formats a numeric grade or GWA using the configured decimal places and
 * rounding/truncation preference.
 */
export function formatGradeNumber(num: number): string {
  const decimals = getGradeDecimalPlaces();
  if (getSetting(SettingsKeys.GRADE_TRUNCATE_DECIMALS)) {
    const factor = Math.pow(10, decimals);
    const adjusted = num + Math.sign(num) * 1e-12;
    return (Math.trunc(adjusted * factor) / factor).toFixed(decimals);
  }
  return num.toFixed(decimals);
}
