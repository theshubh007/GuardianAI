/**
 * Validation utilities for request payloads
 */

export interface ValidationError {
  field: string;
  message: string;
}

export class ValidationResult {
  errors: ValidationError[] = [];

  addError(field: string, message: string): void {
    this.errors.push({ field, message });
  }

  isValid(): boolean {
    return this.errors.length === 0;
  }

  getErrors(): ValidationError[] {
    return this.errors;
  }
}

/**
 * Validate handoff.start payload
 */
export function validateHandoffStart(body: any): ValidationResult {
  const result = new ValidationResult();

  // Required fields
  if (!body.patientId) {
    result.addError('patientId', 'patientId is required');
  } else if (typeof body.patientId !== 'string') {
    result.addError('patientId', 'patientId must be a string');
  } else if (body.patientId.trim().length === 0) {
    result.addError('patientId', 'patientId cannot be empty');
  }

  // Optional fields with type validation
  if (body.by !== undefined && typeof body.by !== 'string') {
    result.addError('by', 'by must be a string');
  }

  if (body.ts !== undefined) {
    if (typeof body.ts !== 'string') {
      result.addError('ts', 'ts must be a string');
    } else if (!isValidISODate(body.ts)) {
      result.addError('ts', 'ts must be a valid ISO 8601 date string');
    }
  }

  return result;
}

/**
 * Validate lab.result payload
 */
export function validateLabResult(body: any): ValidationResult {
  const result = new ValidationResult();

  // Required fields
  if (!body.patientId) {
    result.addError('patientId', 'patientId is required');
  } else if (typeof body.patientId !== 'string') {
    result.addError('patientId', 'patientId must be a string');
  } else if (body.patientId.trim().length === 0) {
    result.addError('patientId', 'patientId cannot be empty');
  }

  if (!body.name) {
    result.addError('name', 'name is required');
  } else if (typeof body.name !== 'string') {
    result.addError('name', 'name must be a string');
  } else if (body.name.trim().length === 0) {
    result.addError('name', 'name cannot be empty');
  }

  if (body.value === undefined || body.value === null) {
    result.addError('value', 'value is required');
  } else if (typeof body.value !== 'number') {
    result.addError('value', 'value must be a number');
  } else if (isNaN(body.value)) {
    result.addError('value', 'value cannot be NaN');
  }

  // Optional fields with type validation
  if (body.unit !== undefined && typeof body.unit !== 'string') {
    result.addError('unit', 'unit must be a string');
  }

  if (body.flag !== undefined) {
    if (typeof body.flag !== 'string') {
      result.addError('flag', 'flag must be a string');
    } else if (!['normal', 'abnormal', 'critical', 'high', 'low'].includes(body.flag)) {
      result.addError('flag', 'flag must be one of: normal, abnormal, critical, high, low');
    }
  }

  if (body.ts !== undefined) {
    if (typeof body.ts !== 'string') {
      result.addError('ts', 'ts must be a string');
    } else if (!isValidISODate(body.ts)) {
      result.addError('ts', 'ts must be a valid ISO 8601 date string');
    }
  }

  return result;
}

/**
 * Validate feedback payload
 */
export function validateFeedback(body: any): ValidationResult {
  const result = new ValidationResult();

  // Required fields
  if (!body.patientId) {
    result.addError('patientId', 'patientId is required');
  } else if (typeof body.patientId !== 'string') {
    result.addError('patientId', 'patientId must be a string');
  } else if (body.patientId.trim().length === 0) {
    result.addError('patientId', 'patientId cannot be empty');
  }

  if (!body.alertId) {
    result.addError('alertId', 'alertId is required');
  } else if (typeof body.alertId !== 'string') {
    result.addError('alertId', 'alertId must be a string');
  } else if (body.alertId.trim().length === 0) {
    result.addError('alertId', 'alertId cannot be empty');
  }

  if (body.useful === undefined || body.useful === null) {
    result.addError('useful', 'useful is required');
  } else if (typeof body.useful !== 'boolean') {
    result.addError('useful', 'useful must be a boolean');
  }

  if (body.ack_ms === undefined || body.ack_ms === null) {
    result.addError('ack_ms', 'ack_ms is required');
  } else if (typeof body.ack_ms !== 'number') {
    result.addError('ack_ms', 'ack_ms must be a number');
  } else if (body.ack_ms < 0) {
    result.addError('ack_ms', 'ack_ms must be non-negative');
  } else if (isNaN(body.ack_ms)) {
    result.addError('ack_ms', 'ack_ms cannot be NaN');
  }

  // Optional fields with type validation
  if (body.triggeredFeatures !== undefined) {
    if (!Array.isArray(body.triggeredFeatures)) {
      result.addError('triggeredFeatures', 'triggeredFeatures must be an array');
    } else {
      body.triggeredFeatures.forEach((feature: any, index: number) => {
        if (typeof feature !== 'string') {
          result.addError(`triggeredFeatures[${index}]`, 'each feature must be a string');
        }
      });
    }
  }

  return result;
}

/**
 * Validate apify-hook payload
 */
export function validateApifyHook(body: any): ValidationResult {
  const result = new ValidationResult();

  // Required fields
  if (!body.url) {
    result.addError('url', 'url is required');
  } else if (typeof body.url !== 'string') {
    result.addError('url', 'url must be a string');
  } else if (body.url.trim().length === 0) {
    result.addError('url', 'url cannot be empty');
  } else if (!isValidUrl(body.url)) {
    result.addError('url', 'url must be a valid URL');
  }

  if (!body.title) {
    result.addError('title', 'title is required');
  } else if (typeof body.title !== 'string') {
    result.addError('title', 'title must be a string');
  } else if (body.title.trim().length === 0) {
    result.addError('title', 'title cannot be empty');
  }

  if (!body.text) {
    result.addError('text', 'text is required');
  } else if (typeof body.text !== 'string') {
    result.addError('text', 'text must be a string');
  } else if (body.text.trim().length === 0) {
    result.addError('text', 'text cannot be empty');
  }

  // Optional fields with type validation
  if (body.ts !== undefined) {
    if (typeof body.ts !== 'string') {
      result.addError('ts', 'ts must be a string');
    } else if (!isValidISODate(body.ts)) {
      result.addError('ts', 'ts must be a valid ISO 8601 date string');
    }
  }

  return result;
}

/**
 * Validate kb/search payload
 */
export function validateKbSearch(body: any): ValidationResult {
  const result = new ValidationResult();

  // Required fields
  if (!body.query) {
    result.addError('query', 'query is required');
  } else if (typeof body.query !== 'string') {
    result.addError('query', 'query must be a string');
  } else if (body.query.trim().length === 0) {
    result.addError('query', 'query cannot be empty');
  }

  return result;
}

/**
 * Helper: Check if string is a valid ISO 8601 date
 */
function isValidISODate(dateString: string): boolean {
  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date.getTime());
}

/**
 * Helper: Check if string is a valid URL
 */
function isValidUrl(urlString: string): boolean {
  try {
    new URL(urlString);
    return true;
  } catch {
    return false;
  }
}
