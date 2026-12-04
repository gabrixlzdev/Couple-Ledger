/**
 * Shared TypeScript contract for the safe IPC bridge exposed on window.api.
 */
export interface CoupleLedgerApi {
  /** Verifies round-trip IPC communication between Renderer, Preload, and Main. */
  ping: () => Promise<string>;
}

declare global {
  interface Window {
    // Optional when viewing the Renderer standalone in a regular browser via dev:renderer.
    api?: CoupleLedgerApi;
  }
}
