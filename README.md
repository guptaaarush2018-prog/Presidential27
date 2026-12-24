# Can I Afford to Switch?

*In-Browser Local Neural Embeddings, CSP Isolation and Blind Eval Harness*

**[Try it here →](https://guptaaarush2018-prog.github.io/Presidential27/)**

**[Watch the demo video](https://github.com/guptaaarush2018-prog/Presidential27/releases/tag/demo-v1)**

![The Compare page, with three careers side by side and a start deadline for each](docs/screenshot-compare.png)

![The Careers page, with the top three matches for a sample worker](docs/screenshot-careers.png)

If you're worried about AI taking your job, "learn a new skill" isn't much help. The harder question is whether you can afford to, and how long you can wait.

This free website answers that. It suggests three careers that use skills you already have, then gives each one a deadline: **the last month you could start training before your savings won't cover it.** The idea is to plan while you still have a paycheck.

It's meant for any worker in that position, but we started with one job: customer service representative, which about 2.7 million people in the U.S. do. That's the only current job the planner covers today. The savings and deadline math doesn't depend on the job, so adding another one means loading its skills and AI exposure data, then choosing and testing the careers that fit it.

Built for the 2026-27 Presidential SI Challenge, Trailblazer track.

## What it does

| Page | What it is for |
|---|---|
| Home (`index.html`) | What the site does, and a preview of the start deadline |
| My situation (`situation.html`) | State, pay, savings, bills, layoff timing, skills, and a description in your own words |
| AI exposure | Which customer service tasks AI could speed up, and how 11 other careers compare |
| Careers | All 11 careers with match, start deadline and program numbers you can replace |
| Compare | Up to three careers side by side, with a savings chart |
| What if | Seven worries tested against the plan, how far each can go, what could help, and up to four saved scenarios |
| My plan | The start deadline, your start month, one thing to do this week, what to do if a worry comes true, and your own if-then plans |
| Sources | Data, method and limits |

## What AI does, and does not do

| AI | Plain code |
|---|---|
| Compares the user's description with official job tasks | All pay, tax and savings math |
| Runs inside the browser, so the description is never sent anywhere | Skill overlap, ranking and all text on the page |

The model is [all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2), run with Transformers.js. The model and its runtime download (up to 40 MB) the first time someone uses it. The rest of the site works without it.

## Run it

```
npm start        # then open http://localhost:8000
npm install      # only needed for the eval and vendor commands
npm test         # money math tests
npm run eval     # AI matching check on our own sample sentences
npm run eval:blind  # the same check on other people's words, see tests/blind/README.md
npm run vendor   # recopy the AI runtime into vendor/ after changing its version
```

GitHub runs `npm test` on every push and checks that `vendor/` matches the published packages.

## Security and privacy

- There are no accounts, cookies or server. Nothing typed is sent anywhere. Answers are kept in the browser tab (`sessionStorage`) so the pages can share them, and are deleted when the tab closes.
- "Remember my answers on this device" is off unless the user turns it on. It keeps a second copy in `localStorage` until they press "Clear my answers" or turn it off. It warns against using it on a shared or work computer. In a later month, saved dates move forward and the site asks for new savings.
- A Content Security Policy on every page lets it run only code from this site. Only `situation.html` can also contact Hugging Face, which hosts the AI model. Hugging Face can see a visitor's IP address during that download, but not what they typed.
- The AI runtime is stored in `vendor/`, and the model is fixed to one version, so a change on another server cannot change this site.
- `npm start` is reachable only from your own computer.

## Design Decisions & Key Technical Takeaways

The official O*NET tasks for each career are turned into vectors once, by `tools/build_vectors.mjs`, and saved in `data/vectors.json`, so the browser only has to run the model on the user's own words. Each vector is stored as 8-bit integers (scale 250) in base64 to keep the file small, and a test checks that every decoded vector still has length close to 1. Because those vectors came from one exact model, `js/match.js` pins the model to a single revision, and the comment there says to rebuild the file if that ever changes.

A description's score for a career is the average similarity of its three closest tasks, not just the single best one. The site's ranking is half skill overlap and half that score, with a similarity of 0.6 or more counting as a full match. If there's no description, or the model fails to load, the ranking falls back to skills alone, so the AI is never required.

The model only downloads when someone presses the match button on `situation.html`. The runtime is copied into `vendor/` from the npm packages (`tools/vendor.mjs`), and CI fails if that copy drifts from the published versions. The security policy blocks code from any other server, inline scripts, inline styles and `eval`. WebAssembly still needs `'wasm-unsafe-eval'`. We also had to turn off Transformers.js's WASM cache, because it loads code through `blob:` URLs, which the policy blocks. `tests/site.test.mjs` checks the policy on every page, checks that no script imports from another site, and fails on any inline `style=` attribute, since the policy would make those vanish without an error.

The blind test was built so the result can't be nudged. `npm run eval:check` finds mistakes in the raters' sheet without showing any AI answers, ties count as misses, and the AI is compared with a keyword matcher on the same tasks rather than only with guessing. Results come with 95% ranges, a sign test of AI against keywords, and how often the two raters agreed (Cohen's kappa). The sheet of people's words is in `.gitignore`. The main takeaway so far is in the test results below: on our own 22 sentences the AI put the right career first 19 times and keyword matching 18 times, so we can't yet claim the model beats the simpler method.

## Safety

When a plan runs short, the Careers, Compare, What if and My plan pages show the same note: 211 for local help, 988 for emotional support, and FTC advice on choosing training and avoiding payday loans. It is always on the Sources page.

## Test results, December 18, 2026

| Check | Result |
|---|---|
| Tests of money math, what-ifs, saved answers, data files and security rules and AI scoring | 54 of 54 pass |
| AI picks the intended career first | 19 of 22 descriptions |
| AI has the intended career in its top three | 22 of 22 descriptions |
| Keyword matching picks the intended career first | 18 of 22 descriptions |
| The site's final ranking, half skills and half AI, has it first | 17 of 22 descriptions |

The 22 descriptions were written with the tool, not collected from real users, so this is a sanity check and not proof. On these sentences the AI is not clearly better than keyword matching. A [blind test](tests/blind/README.md) on other people's descriptions is ready to run. Testing with real customer service workers is still to do.

## Sources

| Data | Source |
|---|---|
| Wages by state, May 2025 | [BLS Occupational Employment and Wage Statistics](https://www.bls.gov/oes/) |
| Skills and tasks | [O*NET 31.0 Database](https://www.onetcenter.org/database.html), U.S. Department of Labor, Employment and Training Administration, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified. |
| AI exposure of tasks | [GPTs are GPTs](https://github.com/openai/GPTs-are-GPTs), Eloundou and others, 2023, MIT License |
| Job growth, 2025 to 2035 | BLS projections, grouped by [O*NET OnLine](https://www.onetonline.org/) |
| AI runtime in `vendor/` | [Transformers.js](https://github.com/huggingface/transformers.js), Apache 2.0, and [ONNX Runtime](https://github.com/microsoft/onnxruntime), MIT |
| Typeface | Overpass, SIL Open Font License |

## Similar tools

Checked December 13, 2026, from public pages only. We have not yet tested logged-in features.

| Tool | What its page describes |
|---|---|
| [CareerPhases](https://www.careerphases.com/career-transition) | Savings runway, automation risk, skill overlap and target jobs |
| [Deepcomps](https://deepcomps.com/calculator/career-change-cost-calculator/) | Career change cost and break-even months, with BLS wages |
| [Career Janus](https://careerjanus.com/) | AI risk score, three new roles, 12-week roadmap |

We did not see a start deadline for each career on these pages. **To do:** run the same sample worker through each tool and save screenshots.

## Known limits

- **It covers one current job, customer service representative.** The skills, AI exposure and 11 suggested careers were all chosen for that job, so the results won't fit someone in a different one.
- **Training time and cost come from a small sample:** up to three published programs per career, at list price before aid. Job search time is 3 months for every career, rounded up from a BLS median for office workers. Sources are in [TRAINING_SOURCES.md](TRAINING_SOURCES.md). Users can replace all three.
- The federal tax figures in `js/money.js` are for 2026, checked December 18, 2026 against [IRS Rev. Proc. 2025-32](https://www.irs.gov/pub/irs-drop/rp-25-32.pdf) and the [Social Security wage base notice](https://www.federalregister.gov/documents/full_text/text/2025/11/03/2025-19763.txt). They need updating for 2027.
- Unemployment benefits are treated as tax-free, but federal tax applies to them.
- A surprise bill is assumed to arrive right away, the hardest time for it.
- The deadline leaves no cushion and is only as good as the numbers entered.
- Taxes assume a single filer with no dependents. State tax is a rough percentage.
- Starting pay is the state's 25th percentile wage. Some beginners earn less.
- AI exposure ratings are from 2023. They describe tasks, not layoffs.
- Skill overlap covers general skills, not job knowledge.
- The ranking ignores AI exposure and job growth. A career that is about as exposed as customer service, or expected to shrink, gets a visible note instead. IT support gets both.
- Deadlines before a layoff assume the person can train around a full-time job. The site does not check class schedules.

## AI tools used to make this

Claude Code wrote the first version of the website, tests and this README from the team's idea.

## Files

`*.html` the eight pages, `js/pages/` one script per page, `js/model.js` ranking, deadlines and next steps, `js/money.js` money math, `js/whatif.js` worries and breaking points, `js/match.js` matching, `js/careers.js` training figures, `js/store.js` saved answers, `js/chart.js` chart, `data/` built data, `vendor/` copied AI runtime, `tools/` scripts that built the data, `tests/` checks.
