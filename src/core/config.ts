/**
 * Build-time configuration constants and session storage key prefix setup.
 */

export const IS_WEB_EXTENSION = __IS_WEB_EXTENSION__;
export const AMIS_BASE_URL = __AMIS_BASE_URL__;
export const AMIS_API_BASE_URL = __AMIS_API_BASE_URL__;
export const AMIS_DOMAIN = __AMIS_DOMAIN__;
declare const __DURENDAL_REPO_URL__: string;

export const DURENDAL_VERSION = __DURENDAL_VERSION__;
export const DURENDAL_COMMIT = __DURENDAL_COMMIT__;
export const DURENDAL_REPO_URL = __DURENDAL_REPO_URL__;
export const DURENDAL_BUILD_TIME = __DURENDAL_BUILD_TIME__;
export const DURENDAL_LICENSE = __DURENDAL_LICENSE__;
export const DURENDAL_LOGO_DATA_URL = __DURENDAL_LOGO_DATA_URL__;

let initMagicKey = null;
if (!IS_WEB_EXTENSION) {
  initMagicKey = localStorage.getItem("_magic");
  if (initMagicKey == null) {
    initMagicKey = crypto.randomUUID();
    localStorage.setItem("_magic", initMagicKey);
    console.warn(
      "A new magic key was generated for this AMIS client: " + initMagicKey
    );
  }
}
export const MAGIC_KEY = initMagicKey ? initMagicKey + "_" : "";
if (MAGIC_KEY) {
  console.warn("Your magic key prefix for this session is: " + MAGIC_KEY);
}
