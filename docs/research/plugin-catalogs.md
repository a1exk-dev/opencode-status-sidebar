# Catalogs that list opencode 2 Plugins

<!-- cspell:ignore anomalyco feega hashgraph mercato noindex qunqin zhuikan -->

Question: which catalogs show opencode Plugins today, and what does each catalog ask for? Ticket: [Which catalogs list opencode 2 Plugins, and what does each ask for?](https://github.com/a1exk-dev/opencode-status-sidebar/issues/200).

I checked all sources on 2026-12-23. Dates are in UTC. In this file, "our Plugin" is `@a1exk-dev/opencode-status-sidebar`.

## Result

4 catalogs accept an opencode 2 Plugin and are active. The first 3 find our Plugin through npm, or have a short form as a second way in. The fourth takes a pull request.

1. **OpenDock**, **OpenCode Market**, and **opencode.im** scan npm for the keyword `opencode-plugin`. Our `package.json` already has this keyword.
2. **awesome-ai-plugins** (the source of the HOL registry) takes a pull request. It merged opencode 2 sidebars before.

The 2 catalogs that the README of `opencode-skills-autocomplete` names are not good targets on the release day:

- **awesome-opencode** accepts opencode 2 Plugins, but it closes a pull request when the repo has fewer than 25 stars or is less than 30 days old. Our repo has 1 star, and GitHub shows 2026-12-18 as its creation date.
- **The opencode ecosystem page** exists only in the opencode 1 docs. Its last new Plugin came on 2026-10-05, and a bot closes most old pull requests.

**opencode.cafe** has a form, but I found no approval after 2026-02-03.

| Catalog                                                                      | opencode 2 only?                             | Way in                              | Last addition                                 | Open pull requests                  |
| ---------------------------------------------------------------------------- | -------------------------------------------- | ----------------------------------- | --------------------------------------------- | ----------------------------------- |
| [OpenDock](https://www.opendock.net)                                         | Yes, with a V1 or V2 mark                    | npm keyword, or a form              | Daily scan                                    | Not applicable                      |
| [OpenCode Market](https://github.com/awesome-market/awesome-opencode-market) | Yes, no V1 or V2 mark                        | npm keyword, or an issue form       | 2026-12-23                                    | 0                                   |
| [opencode.im](https://opencode.im)                                           | Yes, with a V1 and V2 filter                 | npm keyword and a review, or a form | Not public                                    | Not applicable                      |
| [awesome-ai-plugins](https://github.com/hashgraph-online/awesome-ai-plugins) | Yes, the text of the entry tells the version | Pull request                        | 2026-12-20 (opencode)                         | 174, 5 with "opencode" in the title |
| [awesome-opencode](https://github.com/awesome-opencode/awesome-opencode)     | Yes, the description tells the version       | Pull request                        | 2026-12-17 (a project), 2026-11-01 (a Plugin) | 170                                 |
| [Ecosystem page](https://opencode.ai/v1/docs/ecosystem)                      | Not stated. The page is in the V1 docs       | Pull request                        | 2026-10-05                                    | 105 with "ecosystem" in the title   |
| [opencode.cafe](https://www.opencode.cafe)                                   | Not stated                                   | Form with an account                | 2026-02-03                                    | Not applicable                      |

No catalog has a required image.

## Catalogs that scan npm

### OpenDock

- **Way in:** the daily scan reads npm packages with the keyword `opencode-plugin` or `opencode-plugins` ([`fetch-plugins.mjs`](https://github.com/qunqin24/opendock/blob/main/scripts/fetch-plugins.mjs)). The [About page](https://www.opendock.net/about) says that a Plugin appears after the next daily refresh. The [form](https://www.opendock.net/submit) is for a package without the keyword. It has 1 field, the npm package name.
- **opencode 2:** [`compat.mjs`](https://github.com/qunqin24/opendock/blob/main/scripts/lib/compat.mjs) marks a package `v2` when a dependency list, also `devDependencies`, has `@opencode/plugin`. The exports `./server` and `./tui` give the marks for the server part and the TUI part.
- **Package rules:** the package must be on npm. A description, a repository link, a README, and a license improve the health mark. A model examines if the package is an opencode Plugin.
- **Activity:** the site shows 4,070 Plugins. The repo released version 0.9.1 on 2026-12-23.
- **For our Plugin (inference from the code):** the keyword is there, and `devDependencies` has `@opencode/plugin`. Thus OpenDock will list our Plugin as `v2` with a server part and a TUI part.

### OpenCode Market

This catalog is also a Plugin that shows the catalog in opencode. [opencode-plugins.zhuikan.com](https://opencode-plugins.zhuikan.com) shows the same data, so it needs no separate entry.

- **Way in:** the scan reads npm keywords, for example `opencode-plugin` and `opencode` ([`npm.ts`](https://github.com/awesome-market/awesome-opencode-market/blob/main/pipeline/discover/npm.ts)), and GitHub topics ([`github.ts`](https://github.com/awesome-market/awesome-opencode-market/blob/main/pipeline/discover/github.ts)). An [issue form](https://github.com/awesome-market/awesome-opencode-market/blob/main/.github/ISSUE_TEMPLATE/submission.yml) is the second way.
- **Fields of the form:** a one-line English description and the type (`plugin` or `skill`) are required. The npm name, the repo, other languages, and the categories are optional.
- **Package rules:** the scan needs the keyword and a `main` or `exports` entry, or install text in the README ([`filter.ts`](https://github.com/awesome-market/awesome-opencode-market/blob/main/pipeline/discover/filter.ts)). Then it does a static scan, an AI review, and a test install. For a TUI part, it starts opencode in tmux and looks for a crash ([`tui.ts`](https://github.com/awesome-market/awesome-opencode-market/blob/main/pipeline/verify/tui.ts)). The [README](https://github.com/awesome-market/awesome-opencode-market#what-stands-behind-a-listing) says that a waiting period in a daily digest comes before the release.
- **opencode 2:** the [data file](https://awesome-market.github.io/awesome-opencode-market/index.json) has no field for the major version. It shows the `engines` and `peerDependencies` of the package. 165 approved and verified entries have a TUI part and a peer range that starts at `@opencode/plugin` 2.
- **Activity:** the data file has 5,575 entries, and 4,055 are approved. The newest approved entry was first seen on 2026-12-23. 1 of 10 issues with the label `submission` is open.
- **Reach:** the repo has 3 stars. I did not find the number of users.

### opencode.im

- **Way in:** the [submit page](https://opencode.im/submit) says that the site looks each day for new npm packages with the keyword `opencode-plugin` and with an opencode install example in the README. A person or a process reviews each candidate before publication.
- **Fields of the form:** an npm name or a GitHub repo is required. The npm page and the homepage of the author are optional.
- **opencode 2:** the [list](https://opencode.im/plugins) has the filters "V2 with evidence", "V1 with evidence", and "V2 unknown".
- **Activity:** the site shows 260 Plugins and data as of 2026-12-21. It has no public repo that I found, so I cannot give the date of the last addition.
- **Money:** a sponsored place costs $49 each month. A normal entry shows no price.

## Catalogs that take a pull request

### awesome-ai-plugins and the HOL registry

The [HOL registry](https://hol.org/plugins/opencode-ai-plugins) reads this list. The rules are in [`CONTRIBUTING.md`](https://github.com/hashgraph-online/awesome-ai-plugins/blob/main/CONTRIBUTING.md).

- **Entry form:** one line in `README.md`, below `### OpenCode Plugins`. The description has a maximum of 1 sentence:

  ```markdown
  - [Extension Name](https://github.com/owner/repo) - Description (max 1 sentence).
  ```

- **Rules:** our README must have a tested install flow for opencode. The scan of the catalog must give a score of 75 or more.
- **Condition for the author:** the author of the pull request must star the catalog repo. A status check blocks the merge without the star. The Operator must decide if this is acceptable.
- **opencode 2:** the section has opencode 2 TUI Plugins, for example "OpenCode Attention Inbox", an "OpenCode V2 TUI sidebar inbox".
- **Activity:** 63 merged pull requests have "opencode" in the title. The newest is [Add FewerOC to OpenCode Plugins](https://github.com/hashgraph-online/awesome-ai-plugins/pull/2057) on 2026-12-20. 174 pull requests are open.

### awesome-opencode

The rules are in [`contributing.md`](https://github.com/awesome-opencode/awesome-opencode/blob/main/contributing.md). The maintainer wrote them on 2026-11-01 and added the text about opencode 2 on 2026-11-06.

- **Entry form:** one new file, `data/plugins/<name>.yaml`. The maintainer generates the README, so a pull request must not edit it.

  ```yaml
  name: Your Plugin Name
  repo: https://github.com/owner/repo-name
  tagline: Short punchy summary (max 120 chars, shown in collapsed view)
  description: Longer description. Say "OpenCode V2 only" here.
  min_version: '2.5.1'
  ```

- **Fields:** `name`, `repo`, `tagline`, and `description` are required. `min_version`, `homepage`, `tags`, `scope`, and `installation` are optional ([`schema.json`](https://github.com/awesome-opencode/awesome-opencode/blob/main/data/schema.json)). There is no image field.
- **Rules:** the repo is public, has 25 stars or more, is 30 days old or older, and has a commit in the last 90 days. "A PR that fails any rule is closed." The [closing comment on a different Plugin](https://github.com/awesome-opencode/awesome-opencode/pull/1002) shows that the maintainer uses the star rule.
- **opencode 2:** the file says "V2-first projects are welcome". The list has 2 opencode 2 sidebars, `opencode-skills-tui` (54 stars) and `opencode-dir-tree-tui` (35 stars).
- **Activity:** the maintainer merged about 80 pull requests that add entries on 2026-11-01. After that day, I found only new projects and resources: 2 from the issue triage, Happier, and feega on 2026-12-17. I found no new Plugin. 170 pull requests are open, and 48 of them are from before 2026-11-23.
- **For our Plugin:** the earliest day for a pull request is 2027-01-17, and only with 25 stars.

### The opencode ecosystem page

- **Place:** `opencode.ai/docs/ecosystem` goes to `/v1/docs/ecosystem`. The current docs have no such page. The [docs notes in the opencode repo](https://github.com/anomalyco/opencode/blob/dev/services/site/src/docs/AGENTS.md) say that V1 pages are `noindex` and link to the latest docs.
- **Entry form:** one table row, with a linked name and a description, in [`ecosystem.mdx`](https://github.com/anomalyco/opencode/blob/dev/services/site/src/docs/v1/content/ecosystem.mdx). The page says only "Submit a PR". The pull request must use the [template](https://github.com/anomalyco/opencode/blob/dev/.github/pull_request_template.md) and a title such as `docs(ecosystem): add <name> to ecosystem plugins`.
- **Automatic close:** a bot closes a pull request after 72 hours when it does not follow the template. A second bot closes a pull request that is older than 1 month and has fewer than 2 positive reactions. The [closing comment](https://github.com/anomalyco/opencode/pull/65853) gives the rule.
- **Activity:** the last new Plugin is [opencode-supabase](https://github.com/anomalyco/opencode/pull/49848), on 2026-10-05. Since then, 189 pull requests with "ecosystem" in the title closed without a merge. 105 are open.
- **Possible change:** [docs(ecosystem): add the ecosystem page to the current docs](https://github.com/anomalyco/opencode/pull/74545) is open since 2026-12-21 and has no review. If opencode merges it, the page becomes useful for opencode 2.
- **Official marketplace:** the opencode bot said that a Plugin marketplace is "already on our roadmap" ([feature request](https://github.com/anomalyco/opencode/issues/72789)). The bot gave no date.

## Catalogs that I do not recommend

- **opencode.cafe:** the [form](https://www.opencode.cafe/submit) needs an account. It asks for the type, a product ID (lowercase letters and hyphens), a name, a description, a repo URL, and install text. The homepage and the tags are optional. The [guidelines](https://www.opencode.cafe/guidelines) recommend screenshots. The public data of the site has 54 approved entries, and the last review is from 2026-02-03. Review requests on [GitHub](https://github.com/R44VC0RP/opencode.cafe/issues) from July to November 2026 have no answer from the owner.
- **opencode-mercato:** this [marketplace Plugin](https://github.com/ThomasSanna/opencode-mercato) copies the entries of opencode.cafe, awesome-opencode, and the ecosystem page. It takes no entries, and its last push was on 2026-08-17.

## What our repo needs for these catalogs

- Keep the keyword `opencode-plugin` and `@opencode/plugin` in `package.json`. The 2 items are there today.
- Put an install example with `opencode plugin add @a1exk-dev/opencode-status-sidebar` in the README. OpenCode Market, opencode.im, and awesome-ai-plugins look for it.
- Optional: add the GitHub topic `opencode-plugin`. OpenCode Market also reads topics.

## Not verified

- I submitted no form and no pull request. The text about our Plugin comes from the code and the rules of the catalogs.
- I read the fields of the opencode.im form from its HTML, not from a completed submission.
- `hol.org` blocked my direct request. I read 2 of its pages through a page reader, and I did not see the fields of its form.
- The counts of pull requests by title miss pull requests that use other words.
- The test install of OpenCode Market can fail for our Plugin. I did not run it.
- I looked for catalogs with GitHub and web searches. I can miss a small catalog.
