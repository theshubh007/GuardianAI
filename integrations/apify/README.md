# Apify Actor Configuration

This document describes the Apify web scraper setup for Guardian-Lite's knowledge base refresh system.

## Overview

The Apify actor automatically scrapes hospital policy pages and sends updates to the Guardian-Lite Controller API, keeping the knowledge base current.

## Actor Setup

### 1. Create Apify Account

1. Sign up at [Apify Console](https://console.apify.com)
2. Navigate to Actors → Create New Actor
3. Choose template: **Web Scraper** or **Cheerio Scraper**

### 2. Configure Actor

#### Basic Settings

- **Actor Name:** guardian-lite-policy-scraper
- **Description:** Scrapes hospital policy pages for clinical handoff knowledge base
- **Template:** Web Scraper (for JavaScript-heavy sites) or Cheerio Scraper (for static HTML)

#### Input Configuration

Create `input.json` with the following structure:

```json
{
  "startUrls": [
    {
      "url": "https://hospital.org/policies/pre-op-checklist"
    },
    {
      "url": "https://hospital.org/policies/allergy-verification"
    },
    {
      "url": "https://hospital.org/policies/code-status-documentation"
    },
    {
      "url": "https://hospital.org/policies/lab-critical-values"
    }
  ],
  "maxCrawlDepth": 0,
  "maxCrawlPages": 10,
  "proxyConfiguration": {
    "useApifyProxy": true
  },
  "pageFunction": "async function pageFunction(context) { ... }"
}
```

#### Page Function (Extraction Logic)

For **Web Scraper** template, use this page function:

```javascript
async function pageFunction(context) {
  const { request, log, jQuery: $ } = context;
  
  // Extract page title
  const title = $('h1').first().text().trim() || $('title').text().trim();
  
  // Extract main content (adjust selectors based on actual site structure)
  const contentSelectors = [
    'article',
    '.policy-content',
    '.main-content',
    'main',
    '#content'
  ];
  
  let text = '';
  for (const selector of contentSelectors) {
    const content = $(selector).text();
    if (content && content.length > 100) {
      text = content.trim();
      break;
    }
  }
  
  // Fallback: get all paragraph text
  if (!text) {
    text = $('p').map((i, el) => $(el).text()).get().join('\n').trim();
  }
  
  // Clean up whitespace
  text = text.replace(/\s+/g, ' ').trim();
  
  log.info(`Scraped: ${title} (${text.length} chars)`);
  
  return {
    url: request.url,
    title: title,
    text: text,
    ts: new Date().toISOString()
  };
}
```

For **Cheerio Scraper** template, configure the page function similarly but using Cheerio syntax.



### 3. Configure Webhook

Navigate to Actor Settings → Webhooks → Add Webhook

#### Webhook Configuration

**Settings:**
- **Event Type:** Actor run succeeded
- **Request URL:** `{CONTROLLER_URL}/apify-hook`
  - Example: `http://localhost:3000/apify-hook` (development)
  - Example: `https://guardian-lite.hospital.org/api/apify-hook` (production)
- **HTTP Method:** POST
- **Payload Template:** Custom

**Payload Template:**

```json
{
  "url": "{{resource.defaultDatasetId}}",
  "items": "{{resource.defaultDatasetId}}"
}
```

**Note:** Apify will send the dataset ID. The Controller will need to fetch the actual scraped data using Apify API.

#### Alternative: Direct Payload Webhook

For simpler integration, configure webhook to send scraped data directly:

**Payload Template:**

```handlebars
{
  "results": {{#each resource.defaultDatasetItems}}
    {
      "url": "{{url}}",
      "title": "{{title}}",
      "text": "{{text}}",
      "ts": "{{ts}}"
    }{{#unless @last}},{{/unless}}
  {{/each}}
}
```

**Headers:**
```json
{
  "Content-Type": "application/json",
  "X-Apify-Webhook": "policy-scraper"
}
```

### 4. Environment Variables

If using Apify API to fetch results, add to Controller `.env`:

```env
APIFY_API_TOKEN=your-apify-api-token
```



## Testing the Actor

### Manual Test Run

1. Navigate to your actor in Apify Console
2. Click "Start" with the configured input
3. Monitor the run progress
4. Check the Results tab for scraped data

**Expected Output:**

```json
[
  {
    "url": "https://hospital.org/policies/pre-op-checklist",
    "title": "Pre-Operative Checklist Policy",
    "text": "All patients undergoing surgical procedures must have a complete pre-operative checklist...",
    "ts": "2025-10-17T10:30:00.000Z"
  },
  {
    "url": "https://hospital.org/policies/allergy-verification",
    "title": "Allergy Verification Protocol",
    "text": "Patient allergies must be verified and documented within 24 hours of admission...",
    "ts": "2025-10-17T10:30:15.000Z"
  }
]
```

### Verify Webhook Delivery

1. Start the Guardian-Lite Controller server
2. Run the Apify actor
3. Check Controller logs for webhook receipt:
   ```
   [POST /apify-hook] Received webhook from Apify
   [KnowledgeStore] Upserting policy: Pre-Operative Checklist Policy
   [EventBus] Emitting kb_updated event
   ```
4. Verify data/kb/ directory contains new policy files
5. Check Web App Live Feed for "kb_updated" event

### Verify Knowledge Base Update

**Check file system:**
```bash
ls -la data/kb/
# Should show new files like:
# policy_pre-op-checklist_20251017.json
# policy_allergy-verification_20251017.json
```

**Check file content:**
```bash
cat data/kb/policy_pre-op-checklist_20251017.json
```

**Expected format:**
```json
{
  "id": "policy_pre-op-checklist_20251017",
  "title": "Pre-Operative Checklist Policy",
  "source_url": "https://hospital.org/policies/pre-op-checklist",
  "text": "All patients undergoing surgical procedures...",
  "last_crawled": "2025-10-17T10:30:00.000Z"
}
```

### Test Knowledge Base Search

Use the Controller API to verify new policies are searchable:

```bash
curl -X POST http://localhost:3000/kb/search \
  -H "Content-Type: application/json" \
  -d '{"query": "pre-operative checklist"}'
```

**Expected response:**
```json
{
  "snippets": [
    {
      "source_url": "https://hospital.org/policies/pre-op-checklist",
      "title": "Pre-Operative Checklist Policy",
      "text": "All patients undergoing surgical procedures must have..."
    }
  ]
}
```

## Scheduling

### Set Up Periodic Runs

Configure the actor to run automatically:

1. Navigate to Actor → Schedules → Create Schedule
2. **Schedule Name:** Daily Policy Refresh
3. **Cron Expression:** `0 2 * * *` (runs at 2 AM daily)
4. **Timezone:** Your hospital's timezone
5. **Input:** Use the same input.json configuration

**Alternative schedules:**
- Weekly: `0 2 * * 0` (Sunday at 2 AM)
- Twice daily: `0 2,14 * * *` (2 AM and 2 PM)

## Monitoring

### Check Actor Runs

Monitor actor performance in Apify Console:

- **Success Rate:** Should be >95%
- **Average Duration:** Typically 30-60 seconds for 4-5 pages
- **Data Quality:** Verify text length >100 characters per page

### Troubleshooting

**Issue: No data scraped**
- Check page selectors in pageFunction
- Verify URLs are accessible
- Test with browser DevTools to find correct selectors

**Issue: Webhook not received**
- Verify Controller URL is publicly accessible
- Check firewall/network settings
- Test webhook with curl:
  ```bash
  curl -X POST http://localhost:3000/apify-hook \
    -H "Content-Type: application/json" \
    -d '{"url":"test","title":"Test","text":"Test content","ts":"2025-10-17T10:00:00Z"}'
  ```

**Issue: Incomplete text extraction**
- Adjust content selectors in pageFunction
- Increase maxCrawlDepth if content is on multiple pages
- Check for JavaScript-rendered content (use Web Scraper instead of Cheerio)

**Issue: Rate limiting**
- Enable Apify proxy in configuration
- Add delays between requests
- Reduce maxCrawlPages

## Integration with Guardian-Lite

### Controller Webhook Handler

The Guardian-Lite Controller implements the `/apify-hook` endpoint to receive scraped policy data:

**Endpoint:** `POST /apify-hook`

**Expected Payload:**
```json
{
  "url": "https://hospital.org/policies/pre-op-checklist",
  "title": "Pre-Operative Checklist Policy",
  "text": "All patients undergoing surgical procedures...",
  "ts": "2025-10-17T10:30:00.000Z"
}
```

**Controller Processing:**
1. Validates payload schema (url, title, text, ts required)
2. Generates unique policy ID from title and timestamp
3. Calls `KnowledgeStore.upsert()` to save to `data/kb/`
4. Emits `kb_updated` event to EventBus
5. Broadcasts event to Web App via SSE
6. Returns 200 OK

**File Storage Format:**
```
data/kb/policy_pre-op-checklist_20251017.json
```

**File Content:**
```json
{
  "id": "policy_pre-op-checklist_20251017",
  "title": "Pre-Operative Checklist Policy",
  "source_url": "https://hospital.org/policies/pre-op-checklist",
  "text": "All patients undergoing surgical procedures must have...",
  "last_crawled": "2025-10-17T10:30:00.000Z"
}
```

### Web App Integration

When a policy is updated, the Web App displays the event in the Live Feed:

**Event Display:**
```
🔄 KB Updated
Policy refreshed: Pre-Operative Checklist Policy
Source: https://hospital.org/policies/pre-op-checklist
10:30 AM
```

**User Impact:**
- Next handoff will use updated policy for gap detection
- Safety node will cite latest policy version
- No manual intervention required

### StackAI Workflow Integration

The KB Search node in StackAI automatically queries the updated knowledge base:

**Query Flow:**
1. Analyst node identifies potential gaps (e.g., "allergy_missing")
2. KB Search node queries: `POST /kb/search` with `{"query": "allergy verification"}`
3. KnowledgeStore searches all files in `data/kb/` including newly scraped policies
4. Returns matching snippets with source URLs
5. Safety node uses snippets to verify gaps and generate citations

**Example Citation:**
```json
{
  "title": "Allergy Verification Protocol",
  "source_url": "https://hospital.org/policies/allergy-verification",
  "text": "Patient allergies must be verified and documented within 24 hours..."
}
```

## Example Input Configurations

### Minimal Configuration

```json
{
  "startUrls": [
    { "url": "https://hospital.org/policies/pre-op-checklist" }
  ]
}
```

### Production Configuration (Recommended)

See `integrations/apify/input.json` for the complete production configuration with:
- Multiple policy URLs
- Retry logic
- Proxy configuration
- Timeout settings
- Custom page function for content extraction

### Development/Testing Configuration

```json
{
  "startUrls": [
    { "url": "https://hospital.org/policies/pre-op-checklist" }
  ],
  "maxCrawlDepth": 0,
  "maxCrawlPages": 1,
  "proxyConfiguration": {
    "useApifyProxy": false
  }
}
```

## Best Practices

### 1. URL Selection

**Choose High-Value Policies:**
- Pre-operative checklists
- Allergy verification protocols
- Lab critical value policies
- Code status documentation
- Medication reconciliation guidelines

**Avoid:**
- Administrative policies (HR, billing)
- Outdated or archived policies
- Policies behind authentication (unless configured)
- Policies with frequent minor updates (daily)

### 2. Content Extraction

**Optimize Selectors:**
- Inspect target pages with browser DevTools
- Identify consistent content containers
- Test selectors across multiple policy pages
- Prioritize semantic HTML elements (article, main)

**Quality Checks:**
- Verify text length >100 characters
- Remove navigation, headers, footers
- Preserve formatting for lists and sections
- Clean up excessive whitespace

### 3. Scheduling Strategy

**Recommended Schedules:**
- **Daily:** For frequently updated policies (2 AM)
- **Weekly:** For stable policies (Sunday 2 AM)
- **On-Demand:** Trigger manually after known policy changes

**Avoid:**
- Hourly runs (unnecessary load)
- Peak hours (8 AM - 6 PM)
- Multiple runs per day unless policies change frequently

### 4. Error Handling

**Implement Retries:**
- Set `maxRequestRetries: 3`
- Use exponential backoff
- Monitor failure rate in Apify Console

**Fallback Strategy:**
- Keep previous policy version if scrape fails
- Alert on consecutive failures (3+ runs)
- Manual review for persistent errors

### 5. Data Quality

**Validation Checks:**
- Title not empty
- Text length >100 characters
- URL matches expected domain
- Timestamp is recent (within 24 hours)

**Content Verification:**
- Spot-check scraped content monthly
- Compare with source page manually
- Verify no truncation or corruption
- Test with different policy types

### 6. Security and Compliance

**Access Control:**
- Use Apify proxy to avoid IP blocking
- Respect robots.txt
- Don't scrape authentication-protected pages without permission
- Store API tokens securely in environment variables

**Data Privacy:**
- Policies are public information (no PHI)
- Verify no patient data in scraped content
- Audit scraped data before production use

### 7. Performance Optimization

**Reduce Scrape Time:**
- Set `maxCrawlDepth: 0` (single page only)
- Limit `maxCrawlPages` to expected count
- Use Cheerio Scraper for static HTML (faster)
- Enable proxy only if needed

**Cost Optimization:**
- Monitor Apify usage in console
- Use free tier for development/testing
- Schedule runs during off-peak hours
- Batch multiple URLs in single run

## Troubleshooting Guide

### Common Issues and Solutions

**Issue: Empty text field**
- **Cause:** Incorrect content selectors
- **Solution:** Inspect page HTML, update selectors in pageFunction
- **Test:** Run actor with single URL, check Results tab

**Issue: Webhook not received by Controller**
- **Cause:** Network/firewall blocking, incorrect URL
- **Solution:** 
  - Verify Controller is running and accessible
  - Test with curl: `curl -X POST http://localhost:3000/apify-hook -d '{"url":"test","title":"Test","text":"Test","ts":"2025-10-17T10:00:00Z"}' -H "Content-Type: application/json"`
  - Check Controller logs for errors
  - Use ngrok for local development: `ngrok http 3000`

**Issue: Actor timeout**
- **Cause:** Slow page load, JavaScript rendering
- **Solution:**
  - Increase `navigationTimeoutSecs` to 90
  - Use `waitUntil: ["networkidle2"]`
  - Enable Apify proxy

**Issue: Duplicate policies in KB**
- **Cause:** Multiple runs without cleanup
- **Solution:**
  - KnowledgeStore uses unique IDs (title + date)
  - Old versions remain for audit trail
  - Implement cleanup script if needed

**Issue: Rate limiting from target site**
- **Cause:** Too many requests
- **Solution:**
  - Enable Apify proxy
  - Add delays: `maxRequestsPerMinute: 10`
  - Reduce `maxCrawlPages`
  - Contact site admin for whitelist

**Issue: JavaScript-rendered content not captured**
- **Cause:** Using Cheerio Scraper on dynamic site
- **Solution:**
  - Switch to Web Scraper template
  - Add `waitUntil: ["networkidle2"]`
  - Increase timeout

## Requirements Coverage

This Apify configuration addresses the following Guardian-Lite requirements:

**Requirement 8.1: Automated Policy Scraping**
- Apify actor configured to scrape hospital policy pages
- Scheduled runs ensure regular updates
- Multiple URLs supported for comprehensive coverage

**Requirement 8.2: Webhook Integration**
- Webhook configured to send scraped data to Controller
- Payload includes url, title, text, timestamp
- Verified through test runs and Controller logs

**Requirement 8.3: Knowledge Base Updates**
- Controller `/apify-hook` endpoint receives webhook
- KnowledgeStore.upsert() saves policies to `data/kb/`
- Unique IDs prevent duplicates while preserving history

**Requirement 8.4: Event Broadcasting**
- Controller emits `kb_updated` event to EventBus
- Web App displays update in Live Feed
- StackAI workflow uses updated KB in next handoff

**Requirement 8.5: Policy Search Integration**
- Updated policies immediately searchable via `/kb/search`
- StackAI KB Search node queries updated knowledge base
- Safety node cites latest policy versions

**Requirement 8.6: Data Quality**
- Page function validates text length >100 characters
- Content selectors prioritize main policy text
- Timestamp tracking for audit trail

**Requirement 8.7: Observability**
- Apify Console shows run history and success rate
- Controller logs webhook receipt and processing
- Web App Live Feed displays kb_updated events

## Additional Resources

**Apify Documentation:**
- [Web Scraper Actor](https://apify.com/apify/web-scraper)
- [Cheerio Scraper Actor](https://apify.com/apify/cheerio-scraper)
- [Webhooks Guide](https://docs.apify.com/platform/integrations/webhooks)
- [Scheduling Guide](https://docs.apify.com/platform/schedules)

**Guardian-Lite Integration:**
- See `server/src/knowledgeStore.ts` for KB storage implementation
- See `server/src/routes.ts` for `/apify-hook` endpoint code
- See `DEMO_SCRIPT.md` for end-to-end policy refresh demo

**Support:**
- Apify Support: support@apify.com
- Guardian-Lite Issues: [GitHub Issues](https://github.com/your-org/guardian-lite/issues)

## Revision History

| Date | Version | Changes |
|------|---------|---------|
| 2025-10-17 | 1.0 | Initial actor configuration documentation |
| 2025-10-17 | 1.1 | Added input.json example and integration details |
| 2025-10-17 | 1.2 | Added best practices and troubleshooting guide |

