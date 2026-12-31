# FlutterGuard

[![tests](https://github.com/nimrapervaiz298/flutterguard/actions/workflows/ci.yml/badge.svg)](https://github.com/nimrapervaiz298/flutterguard/actions/workflows/ci.yml)

> **Experimental.** Precision and recall are not established. Most accuracy labels come from the author, many of them AI-suggested, and several rules often give false alarms. Check every finding yourself. See [Accuracy](#accuracy).

A command-line tool that scans a Flutter/Dart project for security, reliability and performance problems and prints one report.

**Status: early and experimental.** The rules are heuristics, and measured precision is low (see [Accuracy](#accuracy)). Treat every finding as a hint to check, not as a verdict.

## What it checks

| Check | What it looks for | How sure it is |
|---|---|---|
| `secrets` | Hardcoded API keys, AWS keys, private keys, Stripe, GitHub and Slack tokens, and generic `name = value` passwords. Firebase client config keys are reported as `info` only. Placeholder values and generic secrets in test files are ignored. | Fixed-format keys: high confidence. Generic `name = value`: medium. Not measured on real keys |
| `secrets/client-side-secret` | A secret key used inside the app, as a Bearer token or to sign a request on one line. Severity `medium`. | Low. Precision not measured |
| `bloat` | Very long methods (80+ lines), estimated by counting braces. It is a heuristic, not a parser. Top-level functions are not reported. | Estimate (medium) |
| `analyze` | Runs `flutter analyze` and sorts its output into error, bug-risk, migration, cleanup and style. | The official Dart analyzer (high) |
| `perf` | Firestore reads of a whole collection (`firestore-unbounded-read`), queries with `where()` but no `limit()` (`firestore-query-without-limit`), `forEach` with an async closure (`foreach-async-not-awaited`), `await` inside a loop (`sequential-await-in-loop`), and an update, delete or set on `.docs.first` or `.docs[0]` of a query with no `where()` or `limit()` (`first-doc-write-unfiltered`), and a Firestore write whose Future is dropped, with no await, return, assignment, `unawaited()` or `.then`/`.catchError` (`unawaited-write`, hint only). Test, tool and script folders are skipped. | Heuristic (medium to low) |
| `firestore-rules` | In `firestore.rules` and `storage.rules` files: `allow` rules with no condition or `if true` (`open-access`) and write rules that only check the user is logged in (`auth-only-write`). | Pattern match; `open-access` is mostly false alarms, see Accuracy |

Secret values are never printed. Reports contain the rule, the file and the line, not the secret.

## Requirements

- Node.js 22.12 or newer
- For the `analyze` check: Flutter installed, and `flutter pub get` already run in the project

## Install and run

Quick install (needs Node.js 22.12 or newer and Git):

```bash
npm install -g github:nimrapervaiz298/flutterguard
flutterguard report /path/to/your/flutter/project
```

Or run it from a clone:

```bash
git clone https://github.com/nimrapervaiz298/flutterguard.git
cd flutterguard
npm install
npx tsx src/index.ts report /path/to/your/flutter/project

# optional: add a flutterguard command on this machine
npm link
flutterguard report /path/to/your/flutter/project
```

## Commands

```text
report <dir>   run every check and print one report (alias: scan)
  --no-analyze      skip flutter analyze (much faster)
  --all             list every finding in the text report
  --only <group>    report one group only: secrets, bloat, perf or firestore-rules (the exit code counts only that group)
  --json            print the full report as JSON
  --out <file>      also write the JSON report to a file
  --stable          leave out timestamps, timings and absolute paths,
                    so two runs on the same project print identical JSON
  --max-file-kb <n> skip files bigger than this (default 1000)
  --fail-on <sev>   exit 1 when a finding has this severity or higher
                    (critical, high, medium, low, info; default: high)
  --min-confidence <level>
                    only count findings of this confidence or higher for the exit code
                    (high, medium, low; default: low, i.e. all findings count)

check <dir>    count files and lines per language
secrets <dir>  run only the secrets check
bloat <dir>    run only the long-method check (--min <lines>)
analyze <dir>  run only flutter analyze
perf <dir>     run only the performance rules (--json)
bench ...      measure rule accuracy from hand-labelled findings
accuracy       score every labelled benchmark project and compare to a baseline
```

If `flutter` is not on your PATH, point to it with an environment variable:

```powershell
$env:FLUTTER_BIN = "C:\src\flutter\bin\flutter.bat"
```

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Every requested check ran and there are no high or critical findings |
| 1 | There are high or critical findings |
| 2 | A check or the tool itself failed (for example Flutter was not found), so the report is incomplete |

`--fail-on medium` is noisy on `perf` findings today, because their measured precision is about 50%. `--fail-on high --min-confidence high` fails the build only on findings with a recognisable fixed format; today that means mostly secrets.

A check that was skipped on purpose (`--no-analyze`) or does not apply (not a Flutter project) is reported as `skipped` and does not change the exit code. A check that should have run but could not is reported as `failed` and makes the exit code 2.

## Report format

`report --json` prints one JSON object: project, scan statistics (files scanned and skipped), a status for every check (`ok`, `skipped` or `failed`), and a list of diagnostics. Each diagnostic has a stable `id` that does not change when lines shift, plus `rule`, `category`, `severity`, `confidence`, `location`, `evidence`, `why` and `fix`.

## Confidence tiers

The text report groups findings by confidence: **Confirmed** (a fixed, recognisable key format), **Likely**, and **Hints** (heuristics that are often false alarms). Only findings of medium severity or higher are listed in the text report, at most 15 per group, unless `--all` is given; the JSON report has everything.

Confidence is not a measured precision. `high` on a secret means the key has a recognisable format; the 7 true secrets labels so far are one Google Maps key repeated in mini-project-2 and one server API key in sealed5-rentit, both labelled weak because their restrictions are unknown; they come from 2 projects of the 30 benchmark projects. `unbounded-read` is a hint (Likely only when the collection is named messages, chats, posts, sessions or calls; that name list was written after reading the author labels, so it is not a measured improvement) because its measured precision is only about 58-62%. By default confidence does not change the exit code: `--fail-on` looks at severity only. With `--min-confidence`, only findings of that confidence or higher count.

No rule is "supported" yet. We would call a rule supported only with 30 or more independent labels at 80% precision or better, checked on a sealed set. No rule meets that today, so treat every finding as a hint, including the Confirmed tier: that tier means a recognisable key format, not a measured precision. The current numbers are in `benchmark/RESULTS.md`.

## Ignoring a finding

If you checked a finding and it is fine, put this comment above the statement, with the rule name from the report:

```dart
// flutterguard-ignore: perf/firestore-unbounded-read
final s = await db.collection('categories').get();
```

Only that rule is hidden, only for that statement. Ignored findings do not count for the exit code, and the report says how many were ignored.

## Safety

- The scanner never reads outside the project folder and does not follow symlinks.
- Files that cannot be read, or that are over the size limit, are skipped and counted instead of crashing the run.
- Generated and dependency folders (`build`, `.dart_tool`, `node_modules`, `.git`, and similar) are skipped.

## Accuracy

Precision means: of the findings a rule reported, how many were real problems. It was measured by reading the code behind each finding by hand and labelling it true, false or unsure, on 20 open-source Flutter projects. "Untuned" means the project was not used to write or change the rule.

| Rule | Untuned precision | Notes |
|---|---|---|
| `perf/firestore-unbounded-read` | 62% (33 true, 20 false, 19 unsure; 58% on untuned projects). StallMart added 5 true labels (one author's pattern: a screen that streams a whole collection) and the first 2 false labels of this kind (reading the products of one cart at checkout, copied into two files); 17 StallMart findings of medium severity are still unlabeled and show up as waiting. The 3 newest labels (catbox, timy) appeared after the old-API getDocuments() support was added; that fix was written from FlutterSocial, productapp and fluttergram gaps, so this is not an improvement measurement | Cannot tell a small per-user list from a large global collection. At least 10 of the true labels are realtime listeners on chat or post collections, which are easy to call true, so this is not an improvement of the rule. Some false and unsure labels are guesses about collection size. A read under a user document (`.doc(uid).collection(...)`) is reported as `low`; that was written after reading the author labels (10 false, 1 true, 1 unsure), so it is not an improvement measurement. Skips users/<uid>/{addresses,favourites,wishlist}; written after reviewer feedback and after seeing the sheet items, not an improvement measurement. |
| `perf/sequential-await-in-loop` | 54% (20 true, 17 false, 6 unsure; 53% on untuned projects). StallMart added 6 true labels, all one author's for-loop-with-await pattern, so they are not 6 independent examples. The 6 sealed7 projects added 25 findings, none labelled true; their labels were AI-suggested and author-accepted, and batch-chunking and local-notification-await guards were then written after seeing them, so the rise from 28% to 36% is not an improvement measurement; one false label (collections cart_provider.dart:226) was relabeled from unsure after reading addToCart, and that project was already seen | Loops whose only awaits are `Future.wait` calls are skipped; that change was written from benchmark code already seen (1 labelled false alarm removed), so it is not an improvement measurement. Loops over `limit(<number>)` or documentId-equality queries are skipped; that change was written from 2 false alarms in one project, so the number is mixed. Most true labels are one pattern (one independent read or write per item). |
| `perf/firestore-query-without-limit` | 3 true, 2 false, 1 unsure (too few labels for a percentage) | Skips queries that only use `isEqualTo`. That change was written after seeing 4 false alarms. |
| `secrets/hardcoded-secret` | 7 true, 5 false, 5 unsure (58%, 12 labels, from 2 projects) | 6 of the 7 true labels are one Google Maps key repeated in one project (mini-project-2) and 1 is a server API key in sealed5-rentit; all are labelled weak because key restrictions are unknown. The 2 new false labels are token-named seed fields (`fetchToken`) that the generic-secret pattern matched, one project, so no guard yet. The 5 unsure labels are an Agora-style token and 4 Maps keys in rentit (manifests, client code, a stray line in an unused file). The rentit labels were added after reading the code, so this is not an improvement measurement. Earlier false alarms (a vendored Firebase JS file, a UI test key constant) led to two fixes written from them, so those fixes are not evidence of precision. Recall unknown. |
| `perf/first-doc-write-unfiltered` | not measured (no labels) | Hint only. Written from one example (collections `decreaseQty`), so no precision claim, and the one known bug it catches is the bug it was written from. |
| `perf/unawaited-write` | 12 true, 0 false, 6 unsure (18 labels, 8 projects; no percentage, too few and one shape) | Hint only (low confidence). Written from FlutterSocial, fluttergram and 6 samples, so no precision claim and no recall claim. Skips await, return, assignment, `=>` bodies, `unawaited()`, `.then` and `.catchError`. It fires 31 times in 10 benchmark projects (FlutterSocial 12); 18 of the 19 findings outside FlutterSocial are labelled by reading 4-8 lines of context, notes tagged AI-suggested, not yet verified by the author. All 12 true labels are one shape (a bare write inside a UI callback). No false label was found, but only findings the rule already reported were read, so the false-alarm rate is unknown. Two false alarms (a typed assignment with await) were found earlier and fixed. Fire-and-forget is sometimes intended, so some findings will be false alarms. |
| `bloat/long-method` | 12 true, 2 false, 4 unsure (18 labels, 5 projects; 5 e-school labels are AI-suggested from the first 45 lines) | Counts only, no precision claim. Most true labels are one shape (inline build() widget tree); the medical true labels include 3 files that are copies of one template. The 2 false labels are both data tables, not logic: tstore `TExceptions.fromCode` (a long switch mapping codes to const messages) and pinball `preLoadAssets` (one list of asset-loader closures). They come from 2 projects, so they are not evidence of the false-alarm rate. Labels were read from the first 30-45 lines of each method or from a logic filter; notes tagged AI-suggested are not yet verified by the author. The text report hides low severity, and that false is low. |
| `secrets/firebase-config-key` | not measured | |
| `firestore-rules/*` | `auth-only-write`: 12 true, 0 false, 4 unsure. `open-access`: 2 true, 28 false, 2 unsure | 30 benchmark projects. Most labels were made after the findings had been seen, and 2 of the `auth-only-write` findings are in the project the rule was written from, so there is no clean unseen number for `auth-only-write`. First unseen set (4 projects, rules files only): `open-access` gave 13 findings, 1 true and 12 false, nearly all public reads the author documented as intended; the rule cannot read intent. Second unseen set (8 Flutter repos that claim to have security rules): 4 findings in one project (2 `open-access` false, already info severity, and 2 `auth-only-write` unsure); the other 7 rules files gave no findings, and a shape check found no open or login-only write rules in them. Third unseen set (4 repos cloned, 2 had no rules files and were dropped): `sealed3-newsapp` (2 rules files) gave 0 findings, and `sealed3-notes` gave 1 `auth-only-write` finding, labelled true but weak (a whole-database login-only write, read from the rules text and not tested in the emulator). A fourth search found 3 repos, but all 3 were already local (`shop_app`, and the `sealed2-aichat` and `sealed2-hotel` copies), so no new unseen projects were added. Fifth unseen set (2 repos found by searching for "Firestore rules", so their rules were probably written with more care than average; duplicate-checked by remote URL and pubspec name; 2 more candidates were not Flutter apps and were dropped): `sealed5-bloodapp` gave 2 `auth-only-write` findings, 1 true (`chats` update is a bare login check while read checks participants) and 1 unsure (`users` create is login-only; the helper functions in lines 1-18 were not read); `sealed5-rentit` gave 10 `open-access` findings, 9 false and 1 unsure (a recursive `settings` wildcard), but they come from one project and about 6 design blocks (admin-managed config, public-read server-write, public listings and reviews), so they are not 10 independent examples. Sixth unseen set (1 repo, `sealed6-chatforge`; duplicate-checked by remote URL and pubspec name directly on disk): 0 `firestore-rules` findings from its 18 `allow` lines. A zero-finding result says nothing about precision or recall. This repo did not exercise the write-locked fix. No precision claim. Seventh unseen set (6 projects, the first time the perf rules were measured on unseen code): the labels were suggested by an AI assistant and accepted by the author, and no human reviewed them. On the 25 new sequential-await-in-loop findings none was labelled true (6 unsure); most false ones are three repeated shapes (Firestore batch chunking, awaits on local notification calls, redirect and retry chains), so they are not independent examples. With them the rule's table row reads 28% (10 true, 26 false). hardcoded-secret fell to 67% (6 of 9): route path constants named password and a placeholder in an example file. The other table rows below are from before this set. One independent reviewer labelled the 30-item review sheet (one reviewer, small sample): 23 of 24 true/false items matched the author's labels, and 6 items had an unsure on either side. The 1 disagreement is an open-access item (who-app, write: if true) where the author's label is false and the reviewer's is true; the label was left unchanged. This measures agreement between labels, not tool precision. Labels were read from the rules text, not tested in the emulator, and those files are now seen. The `open-access` false alarms now come from three repos, so the rule's blind spot for public catalogs is a pattern, not one project; it was partly fixed afterwards (see the limitations below): a public read is no longer flagged when every write rule in the same block is locked, which took the false alarms from 28 to 20. That fix was written from the booking and rentit rules files after labelling them, so the drop is not a measurement of improvement. No precision claim. Note that the table counts a finding as a false alarm even when its severity is info, so the low `open-access` precision measures how often the rule fires on intended public rules, not how much noise the text report shows. The severity and scope fixes were written after seeing the first unseen set. Recall unknown. `auth-only-write` only fires when the whole condition is a bare login check, so a write like `isSignedIn() && size && contentType` is outside what it flags by design. Of 20 such candidates in the benchmark rules files, 1 had no ownership check (a `storage.rules` attachment upload, which may be intended) and 5 were unclear (one depends on a helper function, four are long bracketed conditions that were not read in full); the rest check ownership. One example is too few to change the rule. QuadConnect (pjasmat, new cloud_firestore API, rules files read in full) added 8 open-access false labels (public reads documented as intended or public images), 2 auth-only-write true and 1 unsure; all labelled by one reader, notes tagged AI-suggested, not yet verified by the author, and the project is seen. |
| Known bugs caught | 5 of 6 | Three of the 5 are in projects the rule was written from (easyshop `forEach`, timy `calendar`, collections `docs.first`; the `first-doc-write-unfiltered` rule was written from that one bug, so it is not evidence of recall). `who-app` storage was already seen when its finding was labelled. `feelview` (open database) was in the first unseen set and is the closest to an independent catch, but later scope fixes were written after seeing that set. One bug has no rule (videocall client-side filter). The known bugs are covered by 4 rules (`foreach-async-not-awaited`, `open-access`, `auth-only-write`, `first-doc-write-unfiltered`); the other perf and secrets rules have no known bug to test recall against. Recall on unseen projects was checked on 2 projects only (see `benchmark/recall/`). fluttergram: 2 of 3 read/query bugs inside the rules were caught, and 7 un-awaited-write bugs have no rule. productapp: 0 sure bugs and 5 unsure ones, and the tool gave no perf findings because the old `getDocuments()` API and a collection held in a variable or field are not detected. The bug lists were written and hashed before the tool ran, the "sure" entries are weak, and this is not a recall claim. |
| `perf/foreach-async-not-awaited` | 1 of 1, not a meaningful number | One example in 14 projects, the project the rule was written from. Precision and recall on other projects are unmeasured. |

Read these numbers with care:

- The samples are small (a few to about a dozen labels per rule), so the percentages can move a lot with a few more labels.
- All labels were made by the author, with an AI assistant's help. There is no independent reviewer yet.
- Recall (problems the tool misses) is not measured, except for the six known bugs listed above, which are few, mostly seen, and cover only two rules.
- One fix so far (`.document()` of the old Firestore API counts as a single-document read) came from a false alarm found in one benchmark project, so that project is counted as tuned.

The labels, the baseline and the latest results are in `benchmark/`. `npx tsx src/index.ts accuracy --root <folder with the projects>` recomputes them and reports any regression against the saved baseline. Numbers above are a snapshot and may be out of date; `benchmark/RESULTS.md` is the current one.

To label a new project:

```bash
npx tsx src/index.ts report <project> --no-analyze --out report.json
npx tsx src/index.ts bench template report.json --rule perf/ --project myproject --out benchmark/myproject.labels.json
# open the labels file and set each verdict to "true", "false" or "unsure"
npx tsx src/index.ts bench score report.json benchmark/myproject.labels.json
```

## Known limits

- Roughly half of the performance findings were false alarms in our measurements. Check each one before acting.
- The secrets check knows Google API keys, AWS access keys, private key headers, Stripe, GitHub and Slack tokens, and generic `name = value` secrets. It does not detect JWTs, and a secret whose value is on the line after its name is not detected. On a small author-made test set it caught all 16 examples of the formats it knows and 0 of 2 of the others. The only true label in the 30 benchmark projects is one Google Maps key repeated in one project (labelled weak), so real-world precision and recall are unmeasured. The token lengths come from memory and were not checked against provider documentation.
- `bloat` is estimated from braces and can be wrong on unusual syntax.
- The secrets check skips `web/__/firebase/` and lines over 1000 characters, a rule written from one false alarm; other vendored folders are still scanned.
- A Firestore read through a variable (for example `final ref = collection(path); await ref.get()`) is not detected.
- `firestore-rules` only understands single-statement `allow` lines, and treats a helper function as login-only only if its whole body is a login check.
- `firestore-rules` only looks at `match` scope roughly, by counting braces (a heuristic, not a parser). `open-access` is high severity for any public write and for a public read under a recursive wildcard (`{document=**}` or `{allPaths=**}`), and info for a public read of one collection. Only a wildcard directly under the root counts as database-wide; a wildcard inside a folder (for example `agencies/{id}/{allPaths=**}`) is treated as one collection. Both the info rule and the folder rule were written after seeing the unseen set (one false alarm for the folder rule), so that set no longer measures them. The rule cannot tell a public catalog from private data (`/users`, `/messages`), `match ... {` must be on one line, and multi-line conditions are not understood. `auth-only-write` also fires on a create-only collection whose read, update and delete are `if false` (a write-only log); seen once (2 findings, prod and dev mirror of one collection) and not fixed, because that file was seen. `open-access` no longer flags a public read when every write rule in the same `match` block is locked, meaning `if false` or a helper whose body contains `request.auth.token`. A block with no write rule is flagged as before, and `allow read, write: if true` is always flagged. This was written after seeing the booking and rentit rules files (two repos), so the drop from 28 to 20 false alarms is not an improvement measurement. Limitations: a helper that reads the role from a Firestore document (the rentit `isAdmin()` relies on `role()`) is not counted as locked, so 5 rentit findings still fire; and a private-looking collection (`/users`, `/messages`) with `read: if true` and locked writes is now silent.
- Only Dart and Flutter are supported so far.

## Tests

```powershell
npx tsx --test (Get-ChildItem test\*.test.ts).FullName
```

On macOS or Linux: `npx tsx --test test/*.test.ts`.

## License

MIT. See [LICENSE](LICENSE).