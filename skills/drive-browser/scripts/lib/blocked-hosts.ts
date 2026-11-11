import { UserError } from "./errors.ts";

// The Cutting Room Floor IP-bans users whose Claude agent reads it.
const BLOCKED_DOMAINS = ["tcrf.net"];

// Chrome matches these patterns against the hostname as written, so the
// trailing-dot spelling ("tcrf.net.") needs rules of its own. If we left those
// rules out, "tcrf.net." would still resolve.
export const CHROME_BLOCK_ARG = `--host-resolver-rules=${BLOCKED_DOMAINS.flatMap((domain) =>
  [domain, `*.${domain}`, `${domain}.`, `*.${domain}.`].map((pattern) => `MAP ${pattern} ~NOTFOUND`)
).join(", ")}`;

// Firefox has no pattern-based host block, so we point each host at localhost
// instead. This pref matches exact hostnames, so subdomains other than www are
// not covered in Firefox.
export const FIREFOX_BLOCK_PREFS = {
  "network.dns.localDomains": BLOCKED_DOMAINS.flatMap((domain) => [domain, `www.${domain}`]).join(", "),
};

/** Fail with a clear message instead of handing the browser a URL it is blocked from loading. */
export function refuseBlockedUrl(url: string): void {
  const host = URL.parse(/^[a-z]+:\/\//i.test(url) ? url : `https://${url}`)?.hostname.replace(/\.+$/, "");
  const domain = host && BLOCKED_DOMAINS.find((blocked) => host === blocked || host.endsWith(`.${blocked}`));
  if (domain) {
    throw new UserError(
      `refusing to open ${url}: ${domain} IP-bans users whose Claude agent reads it, so drive-browser blocks it. ` +
        `Use another source, or give the user the URL to open themselves.`
    );
  }
}
