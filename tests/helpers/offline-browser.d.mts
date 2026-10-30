import type { Page } from "@playwright/test";
export function checkOfflineBrowser(
  page: Page,
  origin: string,
  prefix?: string,
): Promise<string[]>;
