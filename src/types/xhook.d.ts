declare module "xhook" {
  export interface XhookRequest {
    url: string;
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
  }

  export interface XhookResponse {
    status: number;
    statusText: string;
    headers?: Record<string, string>;
    data?: unknown;
    text?: string;
  }

  interface XhookStatic {
    before(
      handler: (
        request: XhookRequest,
        callback: (response?: XhookResponse) => void
      ) => void
    ): void;
    after(
      handler: (request: XhookRequest, response: XhookResponse) => void
    ): void;
    enable(): void;
    disable(): void;
  }

  const xhook: XhookStatic;
  export default xhook;
}
