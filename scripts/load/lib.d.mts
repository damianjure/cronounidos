import type { SupabaseClient } from "@supabase/supabase-js";

export type Stack = {
  url: string;
  db: string;
  env: NodeJS.ProcessEnv;
  publishable: string;
  service: string;
  jwtSecret: string;
};
export type LoadUser = {
  i: number;
  id: string;
  email: string;
  personId: string;
};
export type Fixture = { org: string; users: LoadUser[] };

export const ORG_SLUG: string;
export const ROLE: {
  admin: number;
  operators: number[];
  planners: number[];
  firstMember: number;
};
export function localStack(): Stack;
export function psql(stack: Stack, sql: string): string;
export function psqlAsync(stack: Stack, sql: string): Promise<void>;
export function mintToken(stack: Stack, user: LoadUser, ttl?: number): string;
export function rpcClient(stack: Stack, token?: string): SupabaseClient;
export function sessionCookie(
  stack: Stack,
  user: LoadUser,
  token: string,
): Promise<string>;
export function ensureFixture(stack: Stack, members?: number): Promise<Fixture>;
export function block(name: string, minutes?: number): Record<string, unknown>;
export function nextLoadDate(): string;
export function meta(title: string, date?: string): Record<string, unknown>;
export function call<T = Record<string, unknown>>(
  client: SupabaseClient,
  fn: string,
  args: Record<string, unknown>,
): Promise<T>;
export function publishedMeeting(
  stack: Stack,
  fx: Fixture,
  admin: SupabaseClient,
  title: string,
  blocks: number,
  members: LoadUser[],
): Promise<{ meetingId: string; version: number }>;
export function stats(values: number[]): {
  n: number;
  p50?: number;
  p95?: number;
  max?: number;
};
