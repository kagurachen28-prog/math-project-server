# Schema Documentation Index

**Generated:** {{generatedDate}}

This documentation provides details about all JSON Schemas used in the Math Project. The schemas are organized by category below.

## Contents

{{#each categories as |schemas category|}}
- [{{category}}](#{{category}})
{{/each}}

{{#each categories as |schemas category|}}
## {{category}}

| Schema | Version | Description |
|--------|---------|-------------|
{{#each schemas}}
| [{{name}}](./{{path}}) | {{version}} | {{description}} |
{{/each}}

{{/each}}

## Using Schemas for Validation

### Server-side Validation

```javascript
const Ajv = require('ajv');
const ajv = new Ajv({ allErrors: true });

// Load the schema
const schema = require('./path/to/schema.json');
const validate = ajv.compile(schema);

// Validate data
function validateData(data) {
  const isValid = validate(data);
  if (!isValid) {
    return {
      valid: false,
      errors: validate.errors
    };
  }
  return { valid: true };
}
```

### Client-side Validation

```javascript
import Ajv from 'ajv';
import schema from '../schemas/example_schema.json';

const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile(schema);

// In a React component
function validateForm(formData) {
  const isValid = validate(formData);
  if (!isValid) {
    return {
      valid: false,
      errors: validate.errors.map(err => ({
        field: err.dataPath.replace(/^\./, ''),
        message: err.message
      }))
    };
  }
  return { valid: true };
}
```

## Schema Version Control

The Math Project uses semantic versioning (MAJOR.MINOR.PATCH) for schema versions:

- **MAJOR**: Breaking changes that require custom migration scripts
- **MINOR**: Backward compatible schema additions (new fields, etc.)
- **PATCH**: Documentation updates or non-structural changes

For more information on schema version control, see the [Schema Version Control documentation](../schema-version-control.md).

---

*This documentation was automatically generated from JSON Schema definitions.*