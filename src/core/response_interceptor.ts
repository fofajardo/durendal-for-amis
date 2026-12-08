/**
 * XHook-based HTTP response interceptor for persisting AMIS API payloads and applying overrides.
 */

import { getVal, getValSilent, setVal, subst, persist } from "./globals.js";
import { StorageKeys } from "./storage_keys.js";
import { getMappings, matchesEndpoint, extractTermId } from "./mappings.js";
import { showCurriculumButton } from "#features/curriculums/curriculums.js";
import { getSetting, SettingsKeys } from "#core/settings.js";
import type { StudentTermItem } from "#types/amis.js";
import type { ApiMapping } from "./mappings.js";
import type { XhookRequest, XhookResponse } from "xhook";
import xhook from "xhook";

type ResponseHook = (request: XhookRequest) => void;
type ResponseOverrideHook = (
  request: XhookRequest,
  response: XhookResponse,
  mappings: ApiMapping[]
) => void;

const responseHooks: ResponseHook[] = [];
const responseOverrideHooks: ResponseOverrideHook[] = [];
let interceptionGuard: () => boolean = () => true;

/**
 * Sets a predicate that controls whether intercepted responses are processed.
 *
 * @param guard - Function returning `true` when interception should run.
 */
export function setInterceptionGuard(guard: () => boolean): void {
  interceptionGuard = guard;
}

/**
 * Registers a callback invoked for every intercepted request before persistence.
 *
 * @param hook - Callback receiving the XHook request.
 */
export function registerResponseHook(hook: ResponseHook): void {
  responseHooks.push(hook);
}

/**
 * Registers a callback that can inspect or mutate intercepted responses after persistence.
 *
 * @param hook - Override callback receiving request, response, and API mappings.
 */
export function registerResponseOverride(hook: ResponseOverrideHook): void {
  responseOverrideHooks.push(hook);
}

xhook.after(function (request, response) {
  if (!interceptionGuard()) {
    return;
  }

  for (const hook of responseHooks) {
    hook(request);
  }

  const mappings = getMappings();

  // Persist API data if the response is OK.
  if (response.status === 200) {
    if (
      request.url.includes("/api/faculties/get-classes") &&
      request.url.includes("summary=true")
    ) {
      const termId = extractTermId(request.url);
      if (termId) {
        persist(response, `${StorageKeys.FACULTY_CLASSES}_${termId}`);
      }
    }

    for (const mapping of mappings) {
      if (!matchesEndpoint(request.url, mapping)) {
        continue;
      }

      const storageKey = mapping.storageKey;
      persist(response, storageKey);

      // Handle enlisted classes per term_id
      if (storageKey === StorageKeys.ENLISTED_CLASSES) {
        const termId = extractTermId(request.url);
        if (termId) {
          persist(response, `${StorageKeys.ENLISTED_CLASSES}_${termId}`);
        }
      }

      // Handle curriculum data
      if (storageKey === StorageKeys.CURRICULUMS) {
        let curriculumsData = response.data;
        if (typeof curriculumsData === "string") {
          try {
            curriculumsData = JSON.parse(curriculumsData);
          } catch (e) {
            // ignore parsing errors
          }
        }
        if (curriculumsData) {
          showCurriculumButton(curriculumsData);
        }
      }

      // Update user ID and SAIS ID if we're storing authentication data.
      if (storageKey === StorageKeys.AUTH_USER_V2) {
        try {
          const data = getVal(StorageKeys.AUTH_USER_V2);
          setVal(StorageKeys.USER_ID, data["user"]["id"]);
          setVal(StorageKeys.SAIS_ID, data["user"]["sais_id"]);
        } catch (e) {
          console.warn("Failed to persist auth data", e);
        }
      }

      // Update campus ID (student number) if we're storing enlistment info.
      if (storageKey === StorageKeys.ENLISTMENT_INFO_V3) {
        try {
          const data = getVal(StorageKeys.ENLISTMENT_INFO_V3);
          const campusId = data["student"]["campus_id"];
          setVal(StorageKeys.CAMPUS_ID, campusId);
          setVal(StorageKeys.ADMISSION_YEAR, campusId.substring(0, 4));
        } catch (e) {
          console.warn("Failed to persist campus id (student number)", e);
        }
      }

      break;
    }
    persist(response, request.url);
  }

  if (
    getSetting(SettingsKeys.PATCH_STUDENT_TERMS_SEMESTRAL_ONLY) &&
    request.url.includes("/api/student-terms")
  ) {
    const data = getValSilent(StorageKeys.STUDENT_TERMS);
    const admissionYear = getValSilent(StorageKeys.ADMISSION_YEAR);
    data["student_terms"] = data["student_terms"]
      .filter(function (term: StudentTermItem) {
        let currentYear = new Date().getFullYear();
        let ay = parseInt(term.ay.split("-")[0]);
        if (ay > currentYear) {
          return false;
        }
        if (admissionYear && ay < parseInt(admissionYear)) {
          return false;
        }
        if (term.term_type === null && term.term === "Midyear") {
          return true;
        }
        return term.term_type === "Semestral";
      })
      .sort(function (term1: StudentTermItem, term2: StudentTermItem) {
        let term1AY = parseInt(term1.ay.split("-")[0]);
        let term2AY = parseInt(term2.ay.split("-")[0]);
        if (term1AY !== term2AY) {
          return term2AY - term1AY;
        }
        const termOrder: Record<string, number> = {
          Midyear: 3,
          "Second Semester": 2,
          "First Semester": 1,
        };
        let normalizeTerm = function (term: string) {
          if (term.startsWith("Mid-Year Term") || term.startsWith("Midyear")) {
            return "Midyear";
          }
          return term;
        };
        let term1Order = termOrder[normalizeTerm(term1.term)] || 0;
        let term2Order = termOrder[normalizeTerm(term2.term)] || 0;
        return term2Order - term1Order;
      });
    setVal(StorageKeys.STUDENT_TERMS_SEMESTRAL_ONLY, JSON.stringify(data));
    subst(response, StorageKeys.STUDENT_TERMS_SEMESTRAL_ONLY, request.url);
    return;
  }

  for (const overrideHook of responseOverrideHooks) {
    overrideHook(request, response, mappings);
  }
});
