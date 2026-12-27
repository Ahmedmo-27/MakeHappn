import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// shortcut: read-only cache, switch to R2 when a page needs revalidation or "use cache".
const config = defineCloudflareConfig({ incrementalCache: staticAssetsIncrementalCache });

const openNextConfig = {
  ...config,
  dangerous: {
    ...config.dangerous,
    // By default the session cookie that proxy.ts refreshes overrides sign-out's delete, so nobody can sign out.
    headersAndCookiesPriority: () => "handler" as const,
  },
};

export default openNextConfig;
