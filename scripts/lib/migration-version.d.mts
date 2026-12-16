export const MIGRATION_NAME: RegExp;
export function parseVersion(version: string): Date | null;
export function formatVersion(date: Date): string;
export function latestVersion(files: string[]): string | null;
export function nextMigrationVersion(files: string[], now?: Date): string;
