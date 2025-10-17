# Input Validation Documentation

## Overview

All POST endpoints in the Controller API now include comprehensive input validation. Invalid requests return a 400 Bad Request status with detailed error information.

## Validation Features

- **Type checking**: Ensures fields are the correct data type (string, number, boolean, array)
- **Required field validation**: Verifies all required fields are present
- **Format validation**: Validates ISO dates, URLs, and enum values
- **Range validation**: Checks numeric values are within acceptable ranges
- **Empty string detection**: Prevents empty strings for required text fields

## Error Response Format

When validation fails, the API returns:

```json
{
  "error": "Invalid request payload",
  "details": [
    {
      "field": "patientId",
      "message": "patientId is required"
    },
    {
      "field": "value",
      "message": "value must be a number"
    }
  ]
}
```

## Endpoint Validation Rules

### POST /events/handoff.start

**Required:**
- `patientId` (string, non-empty)

**Optional:**
- `by` (string)
- `ts` (string, ISO 8601 date format)

**Example Valid Request:**
```json
{
  "patientId": "bed-12",
  "by": "Dr. Smith",
  "ts": "2025-10-17T10:30:00Z"
}
```

**Example Invalid Requests:**
```json
// Missing patientId
{
  "by": "Dr. Smith"
}
// Response: 400 - patientId is required

// Invalid type
{
  "patientId": 123
}
// Response: 400 - patientId must be a string

// Empty patientId
{
  "patientId": ""
}
// Response: 400 - patientId cannot be empty

// Invalid date format
{
  "patientId": "bed-12",
  "ts": "not-a-date"
}
// Response: 400 - ts must be a valid ISO 8601 date string
```

### POST /events/lab.result

**Required:**
- `patientId` (string, non-empty)
- `name` (string, non-empty)
- `value` (number, not NaN)

**Optional:**
- `unit` (string)
- `flag` (string, one of: normal, abnormal, critical, high, low)
- `ts` (string, ISO 8601 date format)

**Example Valid Request:**
```json
{
  "patientId": "bed-12",
  "name": "Troponin",
  "value": 2.8,
  "unit": "ng/mL",
  "flag": "critical",
  "ts": "2025-10-17T10:30:00Z"
}
```

**Example Invalid Requests:**
```json
// Missing required fields
{
  "patientId": "bed-12"
}
// Response: 400 - name is required, value is required

// Invalid value type
{
  "patientId": "bed-12",
  "name": "Troponin",
  "value": "high"
}
// Response: 400 - value must be a number

// Invalid flag value
{
  "patientId": "bed-12",
  "name": "Troponin",
  "value": 2.8,
  "flag": "invalid"
}
// Response: 400 - flag must be one of: normal, abnormal, critical, high, low
```

### POST /feedback

**Required:**
- `patientId` (string, non-empty)
- `alertId` (string, non-empty)
- `useful` (boolean)
- `ack_ms` (number, non-negative, not NaN)

**Optional:**
- `triggeredFeatures` (array of strings)

**Example Valid Request:**
```json
{
  "patientId": "bed-12",
  "alertId": "alert-123",
  "useful": true,
  "ack_ms": 42000,
  "triggeredFeatures": ["allergy_missing", "pending_labs"]
}
```

**Example Invalid Requests:**
```json
// Invalid useful type
{
  "patientId": "bed-12",
  "alertId": "alert-123",
  "useful": "yes",
  "ack_ms": 42000
}
// Response: 400 - useful must be a boolean

// Negative ack_ms
{
  "patientId": "bed-12",
  "alertId": "alert-123",
  "useful": true,
  "ack_ms": -100
}
// Response: 400 - ack_ms must be non-negative

// Invalid triggeredFeatures
{
  "patientId": "bed-12",
  "alertId": "alert-123",
  "useful": true,
  "ack_ms": 42000,
  "triggeredFeatures": "not-an-array"
}
// Response: 400 - triggeredFeatures must be an array
```

### POST /apify-hook

**Required:**
- `url` (string, valid URL format)
- `title` (string, non-empty)
- `text` (string, non-empty)

**Optional:**
- `ts` (string, ISO 8601 date format)

**Example Valid Request:**
```json
{
  "url": "https://example-hospital.org/policies/pre-op-checklist",
  "title": "Preoperative Checklist",
  "text": "Allergies must be verified...",
  "ts": "2025-10-17T10:30:00Z"
}
```

**Example Invalid Requests:**
```json
// Invalid URL
{
  "url": "not-a-url",
  "title": "Policy",
  "text": "Content"
}
// Response: 400 - url must be a valid URL

// Empty text
{
  "url": "https://example.org/policy",
  "title": "Policy",
  "text": ""
}
// Response: 400 - text cannot be empty
```

### POST /kb/search

**Required:**
- `query` (string, non-empty)

**Example Valid Request:**
```json
{
  "query": "pre-op allergy verification"
}
```

**Example Invalid Requests:**
```json
// Missing query
{}
// Response: 400 - query is required

// Empty query
{
  "query": ""
}
// Response: 400 - query cannot be empty

// Invalid type
{
  "query": 123
}
// Response: 400 - query must be a string
```

## Implementation Details

The validation is implemented in `server/src/validation.ts` with dedicated validation functions for each endpoint:

- `validateHandoffStart(body)` - Validates handoff.start payloads
- `validateLabResult(body)` - Validates lab.result payloads
- `validateFeedback(body)` - Validates feedback payloads
- `validateApifyHook(body)` - Validates apify-hook payloads
- `validateKbSearch(body)` - Validates kb/search payloads

Each validation function returns a `ValidationResult` object containing:
- `isValid()` - Returns true if validation passed
- `getErrors()` - Returns array of validation errors with field and message

## Testing Validation

You can test the validation by sending invalid requests to any POST endpoint:

```bash
# Test missing required field
curl -X POST http://localhost:3000/events/handoff.start \
  -H "Content-Type: application/json" \
  -d '{}'

# Test invalid type
curl -X POST http://localhost:3000/events/lab.result \
  -H "Content-Type: application/json" \
  -d '{"patientId":"bed-12","name":"Troponin","value":"not-a-number"}'

# Test invalid enum value
curl -X POST http://localhost:3000/events/lab.result \
  -H "Content-Type: application/json" \
  -d '{"patientId":"bed-12","name":"Troponin","value":2.8,"flag":"invalid"}'
```

All invalid requests will return a 400 status code with detailed error information.
