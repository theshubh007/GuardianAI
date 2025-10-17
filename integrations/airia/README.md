# Airia Integration Configuration

This document describes the Airia gateway setup for Guardian-Lite's LLM routing and PII protection.

## Overview

Airia provides:
- Intelligent model routing based on task requirements
- PII redaction for patient data protection
- Cost optimization through model selection
- Unified API gateway for multiple LLM providers

## Gateway Setup

### 1. Create Airia Account

1. Sign up at [Airia Console](https://console.airia.com)
2. Create a new project: "Guardian-Lite"
3. Generate API key from Settings → API Keys
4. Copy the gateway URL (format: `https://gateway.airia.com/v1/your-project-id`)

### 2. Configure Model Routing Rules

Set up routing rules in Airia Console to optimize for accuracy and cost:

#### Safety Node → High-Accuracy Model (GPT-4)

**Rule Configuration:**
- **Rule Name:** Safety Verification
- **Trigger:** Request contains "clinical safety verification" or "PROCEED/HOLD decision"
- **Target Model:** GPT-4 (OpenAI)
- **Reasoning:** Safety decisions require highest accuracy to prevent clinical errors
- **Temperature:** 0.2 (low for consistency)
- **Max Tokens:** 1000

**Settings:**
```json
{
  "model": "gpt-4",
  "temperature": 0.2,
  "max_tokens": 1000,
  "top_p": 0.95
}
```

#### Analyst Node → Balanced Model (GPT-3.5-Turbo)

**Rule Configuration:**
- **Rule Name:** Clinical Analysis
- **Trigger:** Request contains "I-PASS summary" or "identify gaps"
- **Target Model:** GPT-3.5-Turbo (OpenAI)
- **Reasoning:** Good balance of speed and accuracy for structured analysis
- **Temperature:** 0.3
- **Max Tokens:** 2000

**Settings:**
```json
{
  "model": "gpt-3.5-turbo",
  "temperature": 0.3,
  "max_tokens": 2000,
  "top_p": 0.95
}
```

#### Communicator Node → Balanced Model (GPT-3.5-Turbo)

**Rule Configuration:**
- **Rule Name:** Alert Generation
- **Trigger:** Request contains "generate alert" or "clinical communication"
- **Target Model:** GPT-3.5-Turbo (OpenAI)
- **Reasoning:** Fast response for user-facing messages
- **Temperature:** 0.4 (slightly higher for natural language)
- **Max Tokens:** 500

**Settings:**
```json
{
  "model": "gpt-3.5-turbo",
  "temperature": 0.4,
  "max_tokens": 500,
  "top_p": 0.95
}
```



## PII Redaction Configuration

### Enable PII Protection

Navigate to Airia Console → Security → PII Redaction

**Configuration:**
- **Enable PII Redaction:** ON
- **Redaction Mode:** Mask (replace with placeholders)
- **Entities to Redact:**
  - ✅ Person Names
  - ✅ Medical Record Numbers (MRN)
  - ✅ Social Security Numbers
  - ✅ Phone Numbers
  - ✅ Email Addresses
  - ✅ Physical Addresses
  - ✅ Dates of Birth
  - ❌ Medical Conditions (preserve for clinical context)
  - ❌ Medications (preserve for clinical context)
  - ❌ Lab Values (preserve for clinical context)

**Redaction Strategy:**
```json
{
  "redaction_mode": "mask",
  "preserve_structure": true,
  "entities": {
    "PERSON": {
      "enabled": true,
      "replacement": "[PATIENT_NAME]"
    },
    "MRN": {
      "enabled": true,
      "replacement": "[MRN_XXXXX]"
    },
    "SSN": {
      "enabled": true,
      "replacement": "[SSN_XXX-XX-XXXX]"
    },
    "PHONE": {
      "enabled": true,
      "replacement": "[PHONE]"
    },
    "EMAIL": {
      "enabled": true,
      "replacement": "[EMAIL]"
    },
    "ADDRESS": {
      "enabled": true,
      "replacement": "[ADDRESS]"
    },
    "DATE_OF_BIRTH": {
      "enabled": true,
      "replacement": "[DOB]"
    }
  }
}
```

### Testing PII Redaction

**Test Input:**
```json
{
  "patient": {
    "name": "John Smith",
    "mrn": "MRN-123456",
    "dob": "1958-03-15",
    "phone": "555-123-4567",
    "allergies": ["Penicillin"],
    "meds": ["Lisinopril 10mg"]
  }
}
```

**Expected Output (to LLM):**
```json
{
  "patient": {
    "name": "[PATIENT_NAME]",
    "mrn": "[MRN_XXXXX]",
    "dob": "[DOB]",
    "phone": "[PHONE]",
    "allergies": ["Penicillin"],
    "meds": ["Lisinopril 10mg"]
  }
}
```

**Verification Steps:**
1. Send test request through Airia gateway
2. Check Airia logs to verify PII was redacted before reaching LLM
3. Verify clinical context (allergies, meds) preserved
4. Confirm response maintains clinical utility



## Integrating with StackAI

### Update LLM Node Endpoints

For each LLM node in the StackAI workflow, update the endpoint configuration:

#### 1. Analyst Node
- **Endpoint URL:** `{AIRIA_GATEWAY_URL}/chat/completions`
- **Authentication:** Bearer token with `{AIRIA_API_KEY}`
- **Headers:**
  ```json
  {
    "Authorization": "Bearer {AIRIA_API_KEY}",
    "Content-Type": "application/json",
    "X-Airia-Route-Hint": "clinical-analysis"
  }
  ```

#### 2. Safety Node
- **Endpoint URL:** `{AIRIA_GATEWAY_URL}/chat/completions`
- **Authentication:** Bearer token with `{AIRIA_API_KEY}`
- **Headers:**
  ```json
  {
    "Authorization": "Bearer {AIRIA_API_KEY}",
    "Content-Type": "application/json",
    "X-Airia-Route-Hint": "safety-verification"
  }
  ```

#### 3. Communicator Node
- **Endpoint URL:** `{AIRIA_GATEWAY_URL}/chat/completions`
- **Authentication:** Bearer token with `{AIRIA_API_KEY}`
- **Headers:**
  ```json
  {
    "Authorization": "Bearer {AIRIA_API_KEY}",
    "Content-Type": "application/json",
    "X-Airia-Route-Hint": "alert-generation"
  }
  ```

### Environment Variables in StackAI

Add these to StackAI workflow environment settings:

```env
AIRIA_GATEWAY_URL=https://gateway.airia.com/v1/your-project-id
AIRIA_API_KEY=your-airia-api-key-here
```

## Dashboard Screenshots and Views

### 1. Main Dashboard Overview

**Location:** Airia Console → Dashboard (Home)

**Key Metrics Displayed:**
- Total API Calls (last 24h): ~150-200 calls
- Average Latency: 1.8s
- Total Cost: $2.50-$5.00/day
- Success Rate: 98-99%
- PII Entities Redacted: 300-400/day

**Screenshot Description:**
The main dashboard shows a time-series graph of API calls over the last 24 hours, with peaks during demo/testing periods. Below the graph are four metric cards showing total calls, average latency, cost, and success rate. A pie chart on the right shows model distribution (GPT-4: 30%, GPT-3.5-Turbo: 70%).

**To Capture Screenshot:**
1. Navigate to https://console.airia.com/dashboard
2. Ensure date range is set to "Last 24 Hours"
3. Capture full browser window showing all metric cards

---

### 2. Model Routing Dashboard

**Location:** Airia Console → Routing → Rules

**View Details:**
This view displays all configured routing rules with their trigger conditions and target models.

**Expected Display:**
```
┌─────────────────────────────────────────────────────────┐
│ Routing Rules                                    [+ Add] │
├─────────────────────────────────────────────────────────┤
│ ✓ Safety Verification                                   │
│   Trigger: "clinical safety verification"               │
│   Model: GPT-4                                          │
│   Requests: 45 (last 24h)                               │
│   Avg Latency: 2.1s                                     │
│   Cost: $1.80                                           │
├─────────────────────────────────────────────────────────┤
│ ✓ Clinical Analysis                                     │
│   Trigger: "I-PASS summary"                             │
│   Model: GPT-3.5-Turbo                                  │
│   Requests: 48 (last 24h)                               │
│   Avg Latency: 1.2s                                     │
│   Cost: $0.45                                           │
├─────────────────────────────────────────────────────────┤
│ ✓ Alert Generation                                      │
│   Trigger: "generate alert"                             │
│   Model: GPT-3.5-Turbo                                  │
│   Requests: 52 (last 24h)                               │
│   Avg Latency: 0.9s                                     │
│   Cost: $0.25                                           │
└─────────────────────────────────────────────────────────┘
```

**To Capture Screenshot:**
1. Navigate to Airia Console → Routing → Rules
2. Ensure all three rules are visible
3. Capture the rules list with metrics

---

### 3. PII Redaction Dashboard

**Location:** Airia Console → Security → PII Redaction

**View Details:**
Shows PII detection and redaction statistics with entity type breakdown.

**Expected Display:**
```
┌─────────────────────────────────────────────────────────┐
│ PII Redaction Status                          [Enabled] │
├─────────────────────────────────────────────────────────┤
│ Entities Redacted (Last 24h): 387                       │
│                                                          │
│ Breakdown by Type:                                      │
│   PERSON (Names)        ████████████░░░░  156 (40%)    │
│   MRN                   ████████░░░░░░░░   98 (25%)    │
│   PHONE                 ████░░░░░░░░░░░░   52 (13%)    │
│   DATE_OF_BIRTH         ███░░░░░░░░░░░░░   45 (12%)    │
│   ADDRESS               ██░░░░░░░░░░░░░░   24 (6%)     │
│   EMAIL                 █░░░░░░░░░░░░░░░   12 (3%)     │
│                                                          │
│ Redaction Mode: Mask with Placeholders                  │
│ Clinical Context Preserved: ✓ Yes                       │
└─────────────────────────────────────────────────────────┘
```

**To Capture Screenshot:**
1. Navigate to Airia Console → Security → PII Redaction
2. Ensure statistics are visible for last 24 hours
3. Capture the entity breakdown chart

---

### 4. Cost Analytics Dashboard

**Location:** Airia Console → Analytics → Cost

**View Details:**
Detailed cost breakdown by model, node type, and time period.

**Expected Display:**
```
┌─────────────────────────────────────────────────────────┐
│ Cost Analytics - Last 7 Days                            │
├─────────────────────────────────────────────────────────┤
│ Total Spend: $18.50                                     │
│                                                          │
│ By Model:                                               │
│   GPT-4              ████████████████░░  $12.60 (68%)  │
│   GPT-3.5-Turbo      ████░░░░░░░░░░░░░   $5.90 (32%)  │
│                                                          │
│ By Node Type:                                           │
│   Safety Node        ████████████████░░  $12.60 (68%)  │
│   Analyst Node       ███░░░░░░░░░░░░░░   $3.80 (21%)  │
│   Communicator Node  ██░░░░░░░░░░░░░░░   $2.10 (11%)  │
│                                                          │
│ Daily Average: $2.64                                    │
│ Projected Monthly: $79.20                               │
└─────────────────────────────────────────────────────────┘
```

**To Capture Screenshot:**
1. Navigate to Airia Console → Analytics → Cost
2. Set date range to "Last 7 Days"
3. Capture both model and node type breakdowns

---

### 5. Latency Performance Dashboard

**Location:** Airia Console → Analytics → Performance

**View Details:**
Response time metrics with percentile breakdowns.

**Expected Display:**
```
┌─────────────────────────────────────────────────────────┐
│ Latency Performance - Last 24 Hours                     │
├─────────────────────────────────────────────────────────┤
│ Average Latency: 1.8s                                   │
│                                                          │
│ By Node Type:                                           │
│   Safety Node        Avg: 2.1s  P95: 3.2s  P99: 4.5s  │
│   Analyst Node       Avg: 1.2s  P95: 1.8s  P99: 2.4s  │
│   Communicator Node  Avg: 0.9s  P95: 1.3s  P99: 1.7s  │
│                                                          │
│ Time Series Graph:                                      │
│ 4s ┤                                    ╭╮              │
│ 3s ┤              ╭╮                   ││              │
│ 2s ┤     ╭╮      ││  ╭╮  ╭╮          ││  ╭╮          │
│ 1s ┤╭╮  ││ ╭╮  ││  ││ ││  ╭╮      ││ ││          │
│ 0s ┼┴┴──┴┴─┴┴──┴┴──┴┴─┴┴──┴┴──────┴┴─┴┴──────────│
│    0h  4h  8h  12h 16h 20h 24h                          │
│                                                          │
│ Target: <2s for Safety Node ✓ Met                      │
└─────────────────────────────────────────────────────────┘
```

**To Capture Screenshot:**
1. Navigate to Airia Console → Analytics → Performance
2. Ensure time series graph is visible
3. Capture latency breakdown by node type

---

### 6. Request Logs Dashboard

**Location:** Airia Console → Logs → Requests

**View Details:**
Real-time log stream showing individual requests with routing decisions.

**Expected Display:**
```
┌─────────────────────────────────────────────────────────┐
│ Request Logs                          [Filter] [Export] │
├─────────────────────────────────────────────────────────┤
│ 2025-10-17 14:32:15 | POST /chat/completions           │
│   Route: Safety Verification → GPT-4                    │
│   Latency: 2.1s | Tokens: 856 | Cost: $0.043           │
│   PII Redacted: 3 entities (PERSON, MRN, PHONE)        │
│   Status: 200 OK                                        │
├─────────────────────────────────────────────────────────┤
│ 2025-10-17 14:32:08 | POST /chat/completions           │
│   Route: Clinical Analysis → GPT-3.5-Turbo             │
│   Latency: 1.3s | Tokens: 1,245 | Cost: $0.012         │
│   PII Redacted: 2 entities (PERSON, DOB)               │
│   Status: 200 OK                                        │
├─────────────────────────────────────────────────────────┤
│ 2025-10-17 14:32:02 | POST /chat/completions           │
│   Route: Alert Generation → GPT-3.5-Turbo              │
│   Latency: 0.8s | Tokens: 342 | Cost: $0.003           │
│   PII Redacted: 1 entity (PERSON)                      │
│   Status: 200 OK                                        │
└─────────────────────────────────────────────────────────┘
```

**To Capture Screenshot:**
1. Navigate to Airia Console → Logs → Requests
2. Trigger a test handoff to generate fresh logs
3. Capture 3-5 recent requests showing routing decisions

---

### Monitoring and Analytics

Access Airia Console → Analytics to monitor:

- **Request Volume:** Track API calls per node
- **Model Distribution:** Verify routing rules working correctly
- **Latency:** Monitor response times (target: <2s for Safety node)
- **Cost:** Track spending per model
- **PII Detection:** Review redacted entities count
- **Error Rate:** Monitor failed requests

**Expected Metrics:**
- Safety Node: ~80% GPT-4, ~20% fallback
- Analyst Node: ~100% GPT-3.5-Turbo
- Communicator Node: ~100% GPT-3.5-Turbo
- Average Latency: 1-3 seconds
- PII Redaction Rate: 100% of patient names/MRNs

**Key Performance Indicators (KPIs):**
1. **Routing Accuracy:** 98%+ requests routed to correct model
2. **PII Protection:** 100% of sensitive data redacted
3. **Cost Efficiency:** <$100/month for demo usage
4. **Latency SLA:** 95% of requests <3s
5. **Availability:** 99.9% uptime

## Capturing Dashboard Screenshots

### Preparation Steps

Before capturing screenshots for documentation or demos:

1. **Generate Representative Traffic:**
   ```bash
   # Run multiple test handoffs to populate metrics
   cd server
   npm run demo:handoffs
   ```

2. **Wait for Metrics to Populate:**
   - Allow 5-10 minutes for Airia to aggregate data
   - Refresh dashboard to see updated metrics

3. **Set Optimal Time Range:**
   - Use "Last 24 Hours" for most views
   - Use "Last 7 Days" for cost analytics
   - Ensure sufficient data points visible

### Screenshot Checklist

For complete documentation, capture the following views:

- [ ] Main Dashboard Overview (home page with key metrics)
- [ ] Model Routing Rules (all three rules visible)
- [ ] PII Redaction Statistics (entity breakdown chart)
- [ ] Cost Analytics (model and node breakdowns)
- [ ] Latency Performance (time series graph)
- [ ] Request Logs (3-5 recent requests with routing info)

### Screenshot Storage

Save screenshots with descriptive names:
```
integrations/airia/screenshots/
  01-dashboard-overview.png
  02-routing-rules.png
  03-pii-redaction-stats.png
  04-cost-analytics.png
  05-latency-performance.png
  06-request-logs.png
```

### Using Screenshots in Demos

**Demo Script Integration:**

1. **Show Governance in Action:**
   - Display routing rules dashboard
   - Explain how Safety node gets GPT-4 for accuracy
   - Show cost breakdown demonstrating optimization

2. **Demonstrate PII Protection:**
   - Show PII redaction statistics
   - Open request logs showing redacted entities
   - Explain compliance benefits

3. **Highlight Performance:**
   - Display latency dashboard
   - Point out <2s average response time
   - Show 99%+ success rate

4. **Cost Transparency:**
   - Show cost analytics dashboard
   - Explain model selection strategy
   - Demonstrate ROI of intelligent routing

### Troubleshooting

**Issue: Requests not routing to correct model**
- Check route hints in headers
- Verify routing rules in Airia Console
- Review request logs for trigger matching

**Issue: PII not being redacted**
- Verify PII redaction enabled in console
- Check entity types configuration
- Test with sample data in Airia playground

**Issue: High latency**
- Check Airia status page
- Consider caching frequent requests
- Review model selection (GPT-4 slower than GPT-3.5)

**Issue: Authentication errors**
- Verify API key is valid and not expired
- Check environment variables in StackAI
- Ensure Bearer token format correct

**Issue: Dashboard shows no data**
- Verify API calls are being made through Airia gateway
- Check that AIRIA_GATEWAY_URL is correctly configured
- Ensure sufficient time has passed for metrics aggregation (5-10 min)
- Verify date range filter in dashboard

**Issue: Routing rules not triggering**
- Check X-Airia-Route-Hint header is being sent
- Verify trigger keywords match rule configuration
- Test with exact trigger phrases from rule definitions
- Review request logs to see which rule was matched

---

## Best Practices

### 1. Model Selection Strategy

**High-Stakes Decisions (Safety Node):**
- Always use GPT-4 or equivalent high-accuracy model
- Set low temperature (0.2) for consistency
- Implement fallback to secondary high-accuracy model
- Monitor confidence scores in responses

**Structured Analysis (Analyst Node):**
- Use GPT-3.5-Turbo for cost efficiency
- Moderate temperature (0.3) for structured output
- Validate JSON schema in responses
- Cache common patient patterns

**User-Facing Content (Communicator Node):**
- Use GPT-3.5-Turbo for speed
- Slightly higher temperature (0.4) for natural language
- Keep token limits low (500) for concise alerts
- A/B test message effectiveness

### 2. PII Protection Guidelines

**Always Redact:**
- Patient names, MRNs, SSNs
- Contact information (phone, email, address)
- Dates of birth, exact ages
- Insurance information

**Preserve for Clinical Context:**
- Medical conditions and diagnoses
- Medications and dosages
- Lab values and vital signs
- Allergies and reactions
- Clinical notes and observations

**Audit Regularly:**
- Review PII detection logs weekly
- Test with synthetic data containing PII
- Verify redaction before production deployment
- Document any false positives/negatives

### 3. Cost Optimization

**Monitor and Alert:**
- Set budget alerts at $50, $75, $100/month
- Review cost dashboard weekly
- Identify expensive queries for optimization
- Consider caching for repeated requests

**Optimize Token Usage:**
- Trim unnecessary context from prompts
- Use structured output formats (JSON)
- Set appropriate max_tokens limits
- Compress patient data before sending

**Model Selection:**
- Reserve GPT-4 for critical decisions only
- Use GPT-3.5-Turbo for routine tasks
- Consider Claude or other models for specific use cases
- Benchmark accuracy vs. cost trade-offs

### 4. Performance Monitoring

**Set SLA Targets:**
- Safety Node: <3s (P95)
- Analyst Node: <2s (P95)
- Communicator Node: <1.5s (P95)
- Overall Success Rate: >99%

**Alert on Degradation:**
- Latency exceeds targets for >5 minutes
- Error rate >1% for >10 minutes
- PII redaction failures (immediate alert)
- Cost spike >2x daily average

**Regular Reviews:**
- Weekly: Review latency trends and error logs
- Monthly: Analyze cost trends and model distribution
- Quarterly: Audit PII redaction effectiveness
- Annually: Evaluate model selection strategy

---

## Requirements Coverage

This Airia configuration addresses the following Guardian-Lite requirements:

**Requirement 9.1: LLM Routing**
- All StackAI LLM calls routed through Airia gateway
- Configured via AIRIA_GATEWAY_URL in environment variables
- Verified through request logs showing Airia routing decisions

**Requirement 9.2: PII Redaction**
- PII redaction policies enabled in Airia console
- Patient names, MRNs, and contact info automatically masked
- Clinical context (meds, allergies, labs) preserved
- Tested with synthetic patient data

**Requirement 9.3: Model Selection Rules**
- Routing rules configured for each node type
- Safety node → GPT-4 (high accuracy)
- Analyst/Communicator → GPT-3.5-Turbo (balanced)
- Route hints in request headers trigger correct rules

**Requirement 9.4: Safety Node High-Accuracy Routing**
- Safety verification rule targets GPT-4
- Temperature set to 0.2 for consistency
- Fallback configured for availability
- Monitored via routing dashboard

**Requirement 9.5: Analyst/Communicator Balanced Routing**
- Clinical analysis and alert generation use GPT-3.5-Turbo
- Optimized for speed and cost
- Sufficient accuracy for structured tasks
- Verified through cost analytics

**Requirement 9.6: Telemetry Logging**
- All requests logged with latency, tokens, cost
- Request logs show routing decisions and PII redaction
- Metrics aggregated in analytics dashboards
- Exportable for external analysis

**Requirement 9.7: Dashboard Observability**
- Main dashboard shows request volume, latency, cost, success rate
- Model distribution visible in pie chart
- PII redaction statistics tracked
- Cost breakdown by model and node type
- Performance metrics with percentile breakdowns

---

## Additional Resources

**Airia Documentation:**
- [Getting Started Guide](https://docs.airia.com/getting-started)
- [Routing Rules Reference](https://docs.airia.com/routing)
- [PII Redaction Guide](https://docs.airia.com/security/pii)
- [API Reference](https://docs.airia.com/api)

**Guardian-Lite Integration:**
- See `integrations/stackai/README.md` for StackAI workflow configuration
- See `server/src/stackaiClient.ts` for Controller integration code
- See `DEMO_SCRIPT.md` for end-to-end demo including Airia dashboards

**Support:**
- Airia Support: support@airia.com
- Guardian-Lite Issues: [GitHub Issues](https://github.com/your-org/guardian-lite/issues)

---

## Revision History

| Date | Version | Changes |
|------|---------|---------|
| 2025-10-17 | 1.0 | Initial configuration documentation |
| 2025-10-17 | 1.1 | Added dashboard screenshots section |
| 2025-10-17 | 1.2 | Added best practices and requirements coverage |

