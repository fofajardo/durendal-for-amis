// Ambient declarations for build defines injected by esbuild
declare const __AMIS_BASE_URL__: string;
declare const __AMIS_API_BASE_URL__: string;
declare const __AMIS_DOMAIN__: string;
declare const __DURENDAL_VERSION__: string;
declare const __DURENDAL_COMMIT__: string;
declare const __DURENDAL_BUILD_TIME__: string;
declare const __DURENDAL_LICENSE__: string;
declare const __DURENDAL_LOGO_DATA_URL__: string;
declare const __IS_WEB_EXTENSION__: boolean;

declare module "*.css" {
  const content: string;
  export default content;
}

interface Window {
  __DURENDAL_STORAGE_CACHE__?: Record<string, any>;
  browser?: any;
}
