# Using DeepSeek with RiskLens

The risk scores use trained logistic regression on labelled encounters. A chat model cannot supply a validated readmission probability from a prompt. Do not replace the scoring service with a language model.

DeepSeek could help draft general educational text for review. Keep the API key on the server, send only approved non-patient text, and review responses before publication. Do not send patient records, identifiers or clinical notes to an external provider without an approved privacy and security agreement. The application currently makes no DeepSeek requests.

The [DeepSeek API quick start](https://api-docs.deepseek.com/) documents the endpoint and model names. This PowerShell example sends a generic, non-patient prompt from a server terminal after setting `DEEPSEEK_API_KEY` in its environment.

```powershell
$headers = @{ Authorization = "Bearer $env:DEEPSEEK_API_KEY" }
$body = @{
  model = 'deepseek-flash'
  messages = @(@{ role = 'user'; content = 'Draft a plain-language definition of hospital readmission for a clinician to review.' })
} | ConvertTo-Json -Depth 5
Invoke-RestMethod -Uri 'https://api.deepseek.com/chat/completions' -Method Post -Headers $headers -ContentType 'application/json' -Body $body
```

For an eventual application integration, use a backend-only client with timeouts, quotas, a fixed approved prompt and human review. Confirm the provider's current model ID, retention terms and pricing before enabling it. The third-party router in the supplied screenshot may use different credentials and model IDs. Check its [documentation](https://www.tokenrouter.io/docs) before configuring a router.
