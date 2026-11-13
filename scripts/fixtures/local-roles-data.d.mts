export function fixtureRoles(team: string): {
  key: string;
  approve?: boolean;
  special?: string | null;
  areas?: { team: string; level: string }[];
}[];
