# Test 11 - tcrf.net is blocked

**Validates:** drive-browser never loads tcrf.net (The Cutting Room Floor), which IP-bans users whose Claude agent reads it. `goto` and `up --url` refuse it up front, and both browsers launch with a host block underneath that, which catches clicks, popups, subresources, and `run` scripts.

**Prereqs:** [00-setup](00-setup.md). Step 4 needs Firefox, which [09-firefox](09-firefox.md) downloads (or `up --browser firefox` does on first use).

Every tcrf.net URL here uses port 1, which both browsers refuse to connect to. If both layers of the block regressed at once, the test still could not reach the site.

## Steps

```sh
export DRIVE_BROWSER_WORK=.tmp/drive-browser-11
DB=skills/drive-browser/scripts/drive-browser.ts
PAGE="file://$PWD/skills/drive-browser/skill-tests/fixtures/test-page.html"

# 1. refused before anything launches
$DB up --url www.tcrf.net:1; echo "exit=$?"

# 2. Chrome launches with the host block
$DB up --url "$PAGE"
$DB goto chrome://version >/dev/null
$DB text | grep -o -- '--host-resolver-rules=[^-]*'

# 3. goto refuses every spelling of the domain
$DB goto "$PAGE"
$DB goto https://tcrf.net:1/; echo "exit=$?"
$DB goto TCRF.net.:1; echo "exit=$?"
$DB goto https://a.b.tcrf.net:1/; echo "exit=$?"
$DB text h1
$DB down

# 4. Firefox launches with the host block
$DB up --browser firefox --url "$PAGE"
grep localDomains "$DRIVE_BROWSER_WORK/profile/user.js"
$DB goto https://www.tcrf.net:1/; echo "exit=$?"
$DB down
```

## Verify

- Step 1 and every `goto` in steps 3 and 4 print `drive-browser: refusing to open <url>: tcrf.net IP-bans users whose Claude agent reads it, ...` and `exit=1`. Step 1 starts no browser.
- Step 2 prints `--host-resolver-rules=MAP tcrf.net ~NOTFOUND, MAP *.tcrf.net ~NOTFOUND, MAP tcrf.net. ~NOTFOUND, MAP *.tcrf.net. ~NOTFOUND`.
- Step 3's `text h1` still prints `Test Page`: a refused `goto` leaves the page and the daemon alone.
- Step 4's `grep` prints `user_pref("network.dns.localDomains", "tcrf.net, www.tcrf.net");`.

## Cleanup

```sh
$DB destroy
```
