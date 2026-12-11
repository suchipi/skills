# suchipi-skills

suchipi's personal [Claude Code](https://claude.com/claude-code) plugin marketplace, distributed from [github.com/suchipi/skills](https://github.com/suchipi/skills).

It provides a single plugin - **`suchipi-skills`** - that bundles the skills below. More may be added over time.

## Skills

### `drive-ui-in-docker`

Drive and observe any GUI application running inside a Docker container. It spins up a noVNC desktop (Xvnc + fluxbox + noVNC) with [suchibot](https://github.com/suchipi/suchibot) for mouse/keyboard input and ffmpeg/vncsnapshot for screen capture, so Claude can automate, test, or explore arbitrary desktop UI apps headlessly - clicking through a UI, screenshotting an app, or recording a demo. A human can watch (and take over) the desktop live at `http://localhost:8080/` while Claude drives.

Requires **Docker** on the machine running Claude Code.

### `drive-browser`

Drive and observe a real web browser on the host, no Docker involved. A detached daemon owns a [puppeteer](https://pptr.dev/)-launched browser and runs the page commands, so a helper CLI can navigate, click, type, screenshot, read the DOM, capture console output, run arbitrary puppeteer scripts, and record video across separate invocations. It runs headless by default, and `--headful` opens a real window a human can watch (and take over) while Claude drives. **Chrome or Firefox** - `up --browser firefox` uses puppeteer's WebDriver BiDi support (everything works there except video recording, which is CDP-only).

Requires **Node >= 22.12** on the machine running Claude Code (plus `ffmpeg` if you want video recording). The browser itself is downloaded by puppeteer on first use. The CLI is TypeScript run directly by Node's built-in type stripping, so there is no build step.

### `eval-and-hillclimb`

Build an eval for Claude Code instructions (a skill, rule, or `CLAUDE.md`) and then hillclimb them against it, following [Automating eval design and hillclimbing](https://claude.dev/blog/automating-eval-design-and-hillclimbing/). It runs the built-in `/claude-api build-eval` and `/claude-api hillclimb` commands, with paired `claude -p` trials (with and without the instruction) as the app under test.

Every trial and judge call is a real model call that counts against your plan's usage limits or your API bill.

### `comment-on-markdown`

Leave review comments on a Markdown file in your browser, then have Claude address them. Run `/suchipi-skills:comment-on-markdown path/to/file.md` and Claude starts [markdown-commenter](https://github.com/suchipi/markdown-commenter) on that file and opens it in your browser, where you can highlight text or click on images to comment. When you tell Claude you're done, it stops the server, reads your comments, and works through them. Each run saves its comments to a new file in the project's gitignored scratch dir (or `/tmp` when there isn't one), and Claude never deletes them.

This skill only runs when you invoke it, so Claude won't start it on its own. Requires **Node >= 20.11**, git, and npm. markdown-commenter is cloned from GitHub on first use.

### `explain-diff`

Turn a code change, diff, branch, or PR into a single self-contained HTML page that teaches it. The page has a background section for readers new to the code, an intuition section built on toy examples and HTML diagrams, a walkthrough of the code changes, a glossary, and a five-question interactive quiz. Claude saves it outside the repo with a date-prefixed filename, like `/tmp/2026-01-12-explanation-<slug>.html`.

This skill is derived from other people's work:

- [Geoffrey Litt](https://github.com/geoffreylitt) wrote the original [`explain-diff` skill](https://gist.github.com/geoffreylitt/a29df1b5f9865506e8952488eac3d524), which supplies the whole page structure and format guidance.
- The Glossary section follows a [suggestion by happytomatoe](https://gist.github.com/geoffreylitt/a29df1b5f9865506e8952488eac3d524?permalink_comment_id=6288940#gistcomment-6288940).
- The "Quiz quality" rules are adapted from [yudhiesh-oc's version](https://gist.github.com/geoffreylitt/a29df1b5f9865506e8952488eac3d524?permalink_comment_id=6255388#gistcomment-6255388), which addressed feedback from [Butanium](https://gist.github.com/geoffreylitt/a29df1b5f9865506e8952488eac3d524?permalink_comment_id=6239202#gistcomment-6239202) (the correct answer was always the longest) and [fm1randa](https://gist.github.com/geoffreylitt/a29df1b5f9865506e8952488eac3d524?permalink_comment_id=6245051#gistcomment-6245051) (it was usually in the same position).

### `captioned-videos`

Record short demo videos of how something behaves in a web app, one video per behavior, for a designer or reviewer to watch. A pink dot follows the mouse so the viewer can see what's about to be clicked, and a caption at the bottom says in one sentence what each step shows. Claude plans the list of videos, does setup like logging in off camera, writes a puppeteer script per video, and checks every finished video with a contact sheet of its frames before handing over the paths. It builds on `drive-browser`, which runs the browser.

Requires **Node >= 22.12** and an `ffmpeg` built with libx264. The videos come out as H.264 `.mp4` files, so QuickTime and most other players can open them.

## Installation

Run these inside Claude Code:

```
/plugin marketplace add suchipi/skills
/plugin install suchipi-skills@suchipi-skills
/reload-plugins
```

- The first line registers this repo as a plugin marketplace (it reads `.claude-plugin/marketplace.json`).
- The second installs the `suchipi-skills` plugin from that marketplace (the syntax is `<plugin>@<marketplace>`).
- `/reload-plugins` activates it without restarting Claude Code.

Prefer the shell? The same steps, non-interactively:

```sh
claude plugin marketplace add suchipi/skills
claude plugin install suchipi-skills@suchipi-skills
```

> These commands need a version of Claude Code with plugin support (the `/plugin` command). If you don't have it, update Claude Code first.

## Usage

Skills are model-invoked, except for `comment-on-markdown`: once the plugin is installed, Claude automatically uses a skill when your request matches its description (e.g. "automate this app running in Docker"). You can also invoke one explicitly by its namespaced name:

```
/suchipi-skills:drive-ui-in-docker
```

## Updating and removing

Updates are not automatic by default. Claude Code auto-updates Anthropic's own marketplaces, but third-party ones like this start with auto-update disabled, so pull the latest version by hand:

```
/plugin marketplace update suchipi-skills        # refresh the catalog from GitHub
/plugin update suchipi-skills@suchipi-skills     # update the installed plugin
/reload-plugins                                  # activate it in this session
```

The first line alone isn't enough: installed plugins are copied into their own cache, so refreshing the catalog doesn't move them. There is no release to wait for, though. The plugin pins no `version`, so its version is the git commit, and whatever is on `main` is what you get.

To let Claude Code handle it instead, run `/plugin`, open the **Marketplaces** tab, select **suchipi-skills**, and choose **Enable auto-update**. It then refreshes in the background shortly after each session starts (with a random delay of up to ten minutes, so a running session keeps whatever it launched with), and notifies you to run `/reload-plugins` when something changed. See [Configure auto-updates](https://code.claude.com/docs/en/discover-plugins#configure-auto-updates) for the details, including how to turn auto-updates off globally.

Remove the plugin with:

```
/plugin uninstall suchipi-skills@suchipi-skills
```

The non-interactive `claude plugin marketplace update`, `claude plugin update`, and `claude plugin uninstall` shell commands do the same things.
