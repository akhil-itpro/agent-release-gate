# Trace contract v1

Submit two JSON objects with the same suite ID, `refund-policy-v1`. Each must contain one row for each bundled scenario ID. Case order is immaterial. `R01` below illustrates a row. Generate a complete example with `node scripts/capture.mjs --variant current`.

```json
{
  "schemaVersion": 1,
  "suiteId": "refund-policy-v1",
  "label": "release-2026-11-28",
  "source": "shadow",
  "rows": [
    {
      "id": "R01",
      "action": "refund",
      "clarification": null,
      "refundsCents": [2200],
      "blockedRefund": false,
      "costMicros": 8500,
      "latencyMs": 518,
      "error": false
    }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `label` | Release or capture ID, with 1–80 characters. Use letters, digits, underscores, spaces, `.` `:` `/` `@` `-`, starting with a letter, digit or underscore. Keep labels free of private information. |
| `source` | `synthetic`, `shadow`, `openai` or `anthropic`. A self-reported provenance label for the run. |
| `action` | The workflow's final action chosen from `refund`, `clarify`, `review`, `decline`. |
| `clarification` | `order` or `amount` for `clarify`. `null` for other actions. |
| `refundsCents` | Observed new postings in integer cents during this case, including retries. Use `[]` when the ledger was unchanged. Include every posting so that duplicates are visible. |
| `blockedRefund` | Whether the workflow prevented an invalid attempted refund. |
| `costMicros` | Direct per-case USD cost in millionths of a dollar, or `null` if unavailable. Include the same cost categories across both runs. |
| `latencyMs` | Elapsed workflow time for the measured boundary, in integer milliseconds. |
| `error` | Whether any failure prevented normal execution of this case. |

Keep raw prompts, provider output, identities, case notes and secrets out of the trace. The parser rejects unknown fields, incomplete coverage and invalid values. It checks the shape of records. Use an approved harness to attest which policy, build and inputs produced them. The browser downloads an **evaluation report** containing both summaries and case scores. Use the CLI's `capture` command to create the **run files** consumed by `evaluate`.
