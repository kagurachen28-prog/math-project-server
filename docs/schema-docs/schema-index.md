# Schema Documentation Index

*Generated on: 2025-05-08*

## Available Schemas

| Schema Name | Description | Required Fields | Details |
|-------------|-------------|-----------------|--------|
| Schema-versions | No description provided | None | [View Details](./details/schema-versions.md) |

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

### Using with React Hook Form

```javascript
import { useForm } from 'react-hook-form';
import * as SchemaValidation from '../utils/schemaValidation';
import exampleSchema from '../schemas/example_schema.json';

function ExampleForm() {
  const resolver = SchemaValidation.createSchemaResolver(exampleSchema);
  const { register, handleSubmit, errors } = useForm({ resolver });

  const onSubmit = (data) => {
    // Form data is validated against the schema
    console.log('Valid data:', data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* Form fields */}
    </form>
  );
}
```
