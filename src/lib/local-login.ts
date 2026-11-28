const LOCAL_STACK = /^http:\/\/127\.0\.0\.1:54321\/?$/;

/**
 * One-click sign in for manual testing against the local Supabase stack.
 * Every condition must hold, so a deployed build can never turn it on:
 * the explicit flag, the local stack URL, and no Vercel or production marker.
 */
export function localLoginEnabled(env: NodeJS.ProcessEnv = process.env) {
  return (
    env.CRONO_LOCAL_LOGIN === "1" &&
    LOCAL_STACK.test(env.NEXT_PUBLIC_SUPABASE_URL ?? "") &&
    !env.VERCEL_ENV &&
    !env.VERCEL
  );
}
