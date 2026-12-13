# Can I Afford to Switch?

A free website that helps customer service reps plan for an AI layoff while they still have a paycheck. It suggests three careers that use skills they already have, then gives each one a deadline: **the last month they could start training before their savings won't cover it.**

Built for the 2026-27 Presidential SI Challenge, Trailblazer track.

## What it does

1. The user enters pay, savings, bills and state, and picks a month the layoff might happen.
2. It ranks 11 careers by shared skills. An AI model can also match the user's own words to each career's official tasks.
3. For the top three, it tests every start month over two years and finds the last one that works. If none works, it shows how much more money is needed.
4. It charts savings for starting now, starting at the deadline, or waiting for the layoff.
5. It gives one thing to do this week.

## What AI does, and does not do

| AI | Plain code |
|---|---|
| Compares the user's description with official job tasks | All pay, tax and savings math |
| Runs inside the browser, so the description is never sent anywhere | Skill overlap, ranking and all text on the page |

The model is [all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2), run with Transformers.js. It downloads (about 25 MB) the first time someone uses it. The rest of the site works without it.

## Run it

```
npm start        # then open http://localhost:8000
npm install      # only needed for the two commands below
npm test         # money math tests
npm run eval     # AI matching check
```

## Put it online with GitHub Pages

Settings > Pages > Deploy from a branch > `main` and `/ (root)` > Save. There is no build step.

## Test results, December 13, 2026

| Check | Result |
|---|---|
| Money math tests, including hand calculations and 1,000 random plans | 13 of 13 pass |
| AI picks the intended career first | 19 of 22 descriptions |
| AI has the intended career in its top three | 22 of 22 descriptions |

The 22 descriptions were written with the tool, not collected from real users, so this is a sanity check and not proof. Testing with real customer service workers is still to do.

## Sources

| Data | Source |
|---|---|
| Wages by state, May 2025 | [BLS Occupational Employment and Wage Statistics](https://www.bls.gov/oes/) |
| Skills and tasks | [O*NET 31.0 Database](https://www.onetcenter.org/database.html), U.S. Department of Labor, Employment and Training Administration, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified. |
| AI exposure of tasks | [GPTs are GPTs](https://github.com/openai/GPTs-are-GPTs), Eloundou and others, 2023, MIT License |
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

- **Training time, training cost and job search time are our guesses.** Each needs a real source before the project is submitted. Users can replace them.
- The 2026 federal tax figures in `js/money.js` need checking against the IRS.
- The deadline leaves no cushion and is only as good as the numbers entered.
- Taxes assume a single filer with no dependents. State tax is a rough percentage.
- Starting pay is the state's 25th percentile wage. Some beginners earn less.
- AI exposure ratings are from 2023. They describe tasks, not layoffs.
- Skill overlap covers general skills, not job knowledge.

## AI tools used to make this

Claude Code wrote the first version of the website, tests and this README from the team's idea. Add every other tool the team uses here.

## Files

`js/money.js` money math, `js/match.js` matching, `js/careers.js` training guesses, `js/app.js` page, `data/` built data, `tools/` scripts that built the data, `tests/` checks.
