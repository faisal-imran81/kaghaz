# Accuracy report

Run on 2026-12-24 with `openai/gpt-oss-120b` on Groq, against 24 of the 24 sample documents in `eval/corpus.ts`. Regenerate with `GROQ_API_KEY=... npm run eval`.

Each sample goes through the same steps as an upload: the text is read (OCR for scans and photos), the model picks out the values, and Kaghaz checks every value against the line it came from. Values the sample leaves unscored are not counted.

## Summary

- **95% of 133 values correct**, counting values that are not on the page and were reported as not found.
- **0 wrong or invented values were stamped "Found on page".** This is the failure that matters most, because the person is not asked to check it.
- 86% of correct values were stamped "Found on page"; the rest waited for a check.
- Document type right on 24 of 24.
- 1 values invented, 1 wrong, 5 missed.

## By value

| | Values | Correct | Missed | Wrong | Invented | Wrong but stamped found |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Amount | 24 | 92% | 1 | 1 | 0 | 0 |
| Pay by | 23 | 96% | 1 | 0 | 0 | 0 |
| Amount after due date | 23 | 91% | 1 | 0 | 1 | 0 |
| Issued by | 24 | 100% | 0 | 0 | 0 | 0 |
| Reference no. | 21 | 100% | 0 | 0 | 0 | 0 |
| Period | 18 | 89% | 2 | 0 | 0 | 0 |
| **All** | 133 | 95% | 5 | 1 | 1 | 0 |

## By kind of file

| | Values | Correct | Missed | Wrong | Invented | Wrong but stamped found |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| PDF with text | 83 | 95% | 3 | 0 | 1 | 0 |
| Scanned PDF | 11 | 100% | 0 | 0 | 0 | 0 |
| Phone photo | 39 | 92% | 2 | 1 | 0 | 0 |

## By document

| Document | File | Correct | Type | Seconds |
| --- | --- | ---: | --- | ---: |
| electricity-lahore-pdf | PDF with text | 6 of 6 | right | 2.6 |
| electricity-islamabad-photo | Phone photo | 6 of 6 | right | 35.2 |
| electricity-karachi-pdf | PDF with text | 6 of 6 | right | 34.7 |
| electricity-arrears | PDF with text | 6 of 6 | right | 52.4 |
| electricity-multan-scan | Scanned PDF | 6 of 6 | right | 21.7 |
| electricity-peshawar-rough-photo | Phone photo | 4 of 6 | right | 54.6 |
| electricity-faded-photo | Phone photo | 6 of 6 | right | 35.6 |
| gas-northern-pdf | PDF with text | 6 of 6 | right | 39.7 |
| gas-southern-photo | Phone photo | 6 of 6 | right | 67.5 |
| gas-torn-no-due-date | PDF with text | 6 of 6 | right | 33.2 |
| water-lahore-pdf | PDF with text | 6 of 6 | right | 30.3 |
| water-karachi-quarterly | PDF with text | 6 of 6 | right | 40.2 |
| phone-landline-pdf | PDF with text | 5 of 5 | right | 44.6 |
| internet-fibre-pdf | PDF with text | 6 of 6 | right | 37.2 |
| fee-challan-pdf | PDF with text | 4 of 5 | right | 41.5 |
| fee-challan-photo | Phone photo | 5 of 5 | right | 46.7 |
| fee-challan-scan | Scanned PDF | 5 of 5 | right | 40.6 |
| hostel-challan-photo | Phone photo | 5 of 6 | right | 40.4 |
| date-sheet-pdf | PDF with text | 5 of 5 | right | 40.4 |
| admission-notice-pdf | PDF with text | 3 of 6 | right | 13.9 |
| scholarship-notice-pdf | PDF with text | 5 of 5 | right | 24.6 |
| exam-fee-notice-pdf | PDF with text | 4 of 4 | right | 2.1 |
| class-timings-notice | PDF with text | 5 of 5 | right | 46.6 |
| fee-reminder-photo | Phone photo | 4 of 4 | right | 2.5 |

## What went wrong

### electricity-peshawar-rough-photo

A rough photo: turned, a little blurred and grainy. Phone photo.

- wrong: Amount: expected 3980, got 80 (review)
- missed: Amount after due date: expected 4378, got not found

### fee-challan-pdf

Several fee lines and a fine per day instead of a fixed late amount. PDF with text.

- invented: Amount after due date: expected not found, got 500 (review)

### hostel-challan-photo

A grainy hostel challan photo. Phone photo.

- missed: Period: expected Spring 2027, got not found

### admission-notice-pdf

An application fee and a last date to apply. PDF with text.

- missed: Amount: expected 2500, got not found
- missed: Pay by: expected 2027-06-30, got not found
- missed: Period: expected FALL 2027, got not found
