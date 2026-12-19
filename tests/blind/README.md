# Blind test of the AI matching

**Question:** when real people describe themselves, does the AI pick the career a person would pick? Is it better than simple keyword matching?

You need about 50 descriptions, two raters and one person to run the test.

## 1. Collect descriptions

Ask people who have not seen the site. Adults who have worked with customers are best, but anyone can help. Ask only this:

> In one or two sentences, what do you do well or enjoy, at work or at home? Please leave out names and private details. We may quote your answer in a school project.

- Do not show or mention the 11 careers. That would change what people write.
- Do not collect names, emails or health details. In Google Forms, turn off email collection.
- Use their words exactly as written. Remove a description only if it names someone or is blank, and count how many you removed.

## 2. Make the sheet

Copy `template.csv` into Google Sheets. Put one description in each row of the `text` column.

## 3. Rate without seeing the AI

Two teammates each choose the one career that fits best, **separately and before anyone tries a description on the site**. Work in separate copies, then paste the answers into `rater1` and `rater2`.

Use these names exactly, or `none` if nothing fits:

IT support specialist · Pharmacy technician · Medical assistant · Electrician (apprentice) · Insurance sales agent · Medical records specialist · 911 dispatcher · Phlebotomist · Paralegal · Heating and cooling technician · Social services assistant

Where the raters disagree, talk it over and put the agreed answer in `final`. Otherwise leave `final` empty. Use `none` honestly: many people will not fit any of these.

## 4. Run it

In Google Sheets choose File > Download > Comma-separated values. Save it here as `descriptions.csv`, then:

```
npm run eval:check    # finds mistakes in the sheet and shows no AI answers
npm run eval:blind    # runs the test and saves results.md
```

Finish every rating before the second command. Do not change a rating afterwards.

## 5. Report it

- Report the result whatever it is, including the misses and how often the raters agreed.
- If keyword matching does as well as the AI, say so.
- If you change the matching because of these results, you need new descriptions to test the change fairly.

Git ignores `descriptions.csv`, so people's words are not published by accident. `results.md` quotes the ones the AI missed. Read it before you share or commit it.
