# Schema Documentation Index

*Generated on: 2025-05-08*

## Table of Contents

- [Using Schemas for Validation](#using-schemas-for-validation)

## Using Schemas for Validation

### Server-side Validation

```javascript
const Ajv = require('ajv');
const ajv = new Ajv({ allErrors: true });

// Load the schema
const { userSchema } = require('../data/schema').base;
const validate = ajv.compile(userSchema);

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
import { userSchema } from '../schemas';

const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile(userSchema);

// In a React component
function validateForm(formData) {
  const isValid = validate(formData);
  if (!isValid) {
    return {
      valid: false,
      errors: validate.errors.map(err => ({
        field: err.instancePath.replace(/^\//, ''),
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
import { userSchema } from '../schemas/base';

function UserForm() {
  const resolver = SchemaValidation.createSchemaResolver(userSchema);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver });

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
