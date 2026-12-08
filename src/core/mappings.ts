/**
 * API endpoint-to-storage-key mappings and URL matching helpers.
 */

import { getValSilent } from "./globals.js";
import { StorageKeys } from "./storage_keys.js";
import { showAlert } from "./modals.js";

export interface ApiMapping {
  pattern: string | RegExp;
  storageKey: string;
  matchType: "endsWith" | "regex";
}

/**
 * Builds the list of API endpoint mappings using the current user's stored IDs.
 *
 * @returns Array of `ApiMapping` definitions.
 */
export function getMappings(): ApiMapping[] {
  const userId = getValSilent(StorageKeys.USER_ID);
  const saisId = getValSilent(StorageKeys.SAIS_ID);

  // Map API endpoints to their storage keys.
  const API_MAPPINGS: ApiMapping[] = [
    // Alerts
    {
      pattern: `/api/contents?title_in[]=dashboard+content`,
      storageKey: StorageKeys.CONTENT_DASHBOARD,
      matchType: "endsWith",
    },
    {
      pattern: `/api/contents?title_in[]=dashboard+content&title_in[]=dashboard+greetings`,
      storageKey: StorageKeys.CONTENT_DASHBOARD,
      matchType: "endsWith",
    },
    {
      pattern: `/api/contents?title_in[]=student+enlistment+alert`,
      storageKey: StorageKeys.CONTENT_ENLISTMENTS,
      matchType: "endsWith",
    },
    {
      pattern: `/api/contents?title_in[]=student+enlistment+alert&title_in[]=student+enlistment+instructions`,
      storageKey: StorageKeys.CONTENT_ENLISTMENTS,
      matchType: "endsWith",
    },
    // Authentication
    {
      pattern: `/api/auth/user`,
      storageKey: StorageKeys.AUTH_USER_V2,
      matchType: "endsWith",
    },
    {
      pattern: `/api/users/${userId}?program_record_status=ACTIVE&personal_information=true`,
      storageKey: StorageKeys.USER_INFO_V2_WITH_PRS_PI,
      matchType: "endsWith",
    },
    {
      pattern: `/api/users/${userId}?personal_information=true`,
      storageKey: StorageKeys.USER_INFO_V3,
      matchType: "endsWith",
    },
    // Student Holds
    {
      pattern: `/api/students/student-holds?status=Open&is_positive_indicator=false&for_enlistment=true`,
      storageKey: StorageKeys.STUDENT_HOLDS,
      matchType: "endsWith",
    },
    // Student Info
    {
      pattern: `/api/students/student-holds?user_sais_id=${saisId}`,
      storageKey: StorageKeys.STUDENT_HOLDS,
      matchType: "endsWith",
    },
    {
      pattern: `/api/students/${saisId}?student_enlistment_info=true`,
      storageKey: StorageKeys.ENLISTMENT_INFO_V1,
      matchType: "endsWith",
    },
    {
      pattern: `/api/students/students?student_enlistment_info=true`,
      storageKey: StorageKeys.ENLISTMENT_INFO_V2,
      matchType: "endsWith",
    },
    {
      pattern: new RegExp(
        `/api/students/students\\?student_enlistment_info=true(&term_id=\\d+)?$`
      ),
      storageKey: StorageKeys.ENLISTMENT_INFO_V3,
      matchType: "regex",
    },
    {
      pattern: `/api/students/grades?summarize=true`,
      storageKey: StorageKeys.STUDENT_GRADES,
      matchType: "endsWith",
    },
    {
      pattern: new RegExp(
        `/api/students/enlistments\\?enlistment_user_id=${userId}(&term_id=\\d+)?&enlistedClasses=true$`
      ),
      storageKey: StorageKeys.ENLISTED_CLASSES,
      matchType: "regex",
    },
    // Scheduled Features
    {
      pattern: `/api/scheduled-features?with_status=true`,
      storageKey: StorageKeys.SCHEDULED_FEATURES_V2,
      matchType: "endsWith",
    },
    // Term
    {
      pattern: `/api/get-active-term?role=student`,
      storageKey: StorageKeys.GET_ACTIVE_TERM,
      matchType: "endsWith",
    },
    {
      pattern: `/api/student-terms?order_type=DESC&order_field=ay`,
      storageKey: StorageKeys.STUDENT_TERMS,
      matchType: "endsWith",
    },
    // Curriculums
    {
      pattern: new RegExp(`/api/curriculums(\\?.*)?$`),
      storageKey: StorageKeys.CURRICULUMS,
      matchType: "regex",
    },
  ];

  return API_MAPPINGS;
}

/**
 * Tests whether a request URL matches an `ApiMapping` or suffix pattern.
 *
 * @param url - Request URL to test.
 * @param mapping - `ApiMapping` object or `endsWith` string pattern.
 * @returns `true` if the URL matches the pattern.
 */
export function matchesEndpoint(
  url: string,
  mapping: ApiMapping | string
): boolean {
  const pattern = typeof mapping === "string" ? mapping : mapping.pattern;
  const matchType =
    typeof mapping === "string" ? "endsWith" : mapping.matchType;

  if (matchType === "regex") {
    const regex = pattern instanceof RegExp ? pattern : new RegExp(pattern);
    return regex.test(url);
  } else if (matchType === "endsWith") {
    return url.endsWith(pattern as string);
  }
  showAlert(
    `Unknown endpoint match type: ${matchType}.`,
    "Endpoint match error"
  );
  throw new Error(`Unknown match type: ${matchType}`);
}

/**
 * Extracts the numeric `term_id` query parameter from a URL.
 *
 * @param url - URL string to inspect.
 * @returns Term ID string if found, otherwise `null`.
 */
export function extractTermId(url: string | null | undefined): string | null {
  if (!url || typeof url !== "string") {
    return null;
  }
  const match = url.match(/term_id=(\d+)/);
  return match ? match[1] : null;
}
