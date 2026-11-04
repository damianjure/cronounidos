// Shell-level code loads the Supabase client after hydration, so it never
// weighs on the first render of any page.
export async function loadBrowserClient() {
  const { browserClient } = await import("./browser");
  return browserClient();
}
