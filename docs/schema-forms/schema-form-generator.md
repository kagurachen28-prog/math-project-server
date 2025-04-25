# Schema Form Generator Documentation

*Generated on: April 23, 2025*

This document provides guidance on using the automated form generation utilities that create React forms directly from JSON Schema definitions.

## Overview

The Schema Form Generator simplifies form creation by automatically generating form components based on your existing JSON Schema validation rules. It provides:

- Automatic field type detection based on schema properties
- Pre-configured validation using the same rules as your API
- Consistent UI/UX across all application forms
- Significant reduction in form-related boilerplate code

## Getting Started

### Basic Usage

The simplest way to use the Schema Form Generator is through the `SchemaForm` component:

```jsx
import React from 'react';
import SchemaForm from '../components/forms/SchemaForm';
import userSchema from '../schemas/userSchema.json';

const UserForm = () => {
  const handleSubmit = (data) => {
    console.log('Form submitted:', data);
    // Process form data (e.g., API call)
  };

  return (
    <SchemaForm
      schema={userSchema}
      onSubmit={handleSubmit}
      title="User Information"
    />
  );
};
```

### SchemaForm Component Properties

| Property | Type | Required | Description |
|----------|------|----------|-------------|
| schema | Object | Yes | JSON Schema object that defines the form structure |
| onSubmit | Function | Yes | Handler function called with form data on submission |
| onCancel | Function | No | Handler for cancel button clicks |
| onReset | Function | No | Handler for form reset |
| initialValues | Object | No | Initial values for form fields |
| title | String | No | Form title displayed at the top |
| description | String | No | Form description text |
| submitButtonText | String | No | Text for the submit button (default: "Submit") |
| cancelButtonText | String | No | Text for the cancel button (default: "Cancel") |
| resetButtonText | String | No | Text for the reset button (default: "Reset") |
| showResetButton | Boolean | No | Whether to show reset button (default: true) |
| loading | Boolean | No | Shows loading indicator when true |
| layout | 'vertical' \| 'horizontal' | No | Form layout orientation (default: 'vertical') |
| fieldLayout | Object | No | Grid layout configuration for fields |
| customComponents | Object | No | Custom field components by field name |
| formStyles | Object | No | Additional styles for the form container |

## Advanced Usage

### Customizing Field Layout

You can control the responsive layout of form fields using the `fieldLayout` prop:

```jsx
<SchemaForm
  schema={userSchema}
  onSubmit={handleSubmit}
  fieldLayout={{
    xs: 12,  // Full width on extra-small screens
    sm: 6,   // Half width on small screens
    md: 4,   // One-third width on medium screens
    lg: 3    // Quarter width on large screens
  }}
/>
```

### Custom Field Components

For complex field types or special UI needs, you can provide custom field components:

```jsx
import PhoneInput from '../components/inputs/PhoneInput';

// ...

<SchemaForm
  schema={userSchema}
  onSubmit={handleSubmit}
  customComponents={{
    // Override the "phone" field with a custom component
    phone: (props) => <PhoneInput {...props} />
  }}
/>
```

Custom components receive these props: `name`, `property`, `control`, `errors`, and `isRequired`.

### Direct Form Generation Utility

For more control, you can use the form generation utility directly:

```jsx
import React from 'react';
import { createSchemaForm } from '../utils/schemaFormGenerator';
import userSchema from '../schemas/userSchema.json';

const UserForm = () => {
  // Create a form component from the schema
  const UserSchemaForm = createSchemaForm(userSchema, {
    submitButtonText: 'Save User',
    formTitle: 'User Information'
  });

  const handleSubmit = (data) => {
    console.log('Form submitted:', data);
  };

  return <UserSchemaForm onSubmit={handleSubmit} />;
};
```

### Form with React Hook Form Integration

For advanced form state management, use the `createSchemaFormWithHook` utility:

```jsx
import React from 'react';
import { createSchemaFormWithHook } from '../utils/schemaFormGenerator';
import userSchema from '../schemas/userSchema.json';

// Generate both the form component and a custom hook
const { FormComponent, useSchemaForm } = createSchemaFormWithHook(userSchema);

const UserFormWithHook = () => {
  // Get form methods and the FormComponent
  const { 
    handleSubmit, 
    watch, 
    formState: { errors }, 
    reset 
  } = useSchemaForm();

  // Watch specific field value
  const userRole = watch('role');

  const onSubmit = (data) => {
    console.log('Form submitted:', data);
  };

  return (
    <div>
      {userRole === 'admin' && <div>Admin options will appear here</div>}
      
      <FormComponent 
        onSubmit={onSubmit}
        title="User Information"
      />
    </div>
  );
};
```

## JSON Schema Extensions for UI Control

The form generator supports special UI hints in your JSON Schema to control form rendering:

```json
{
  "type": "object",
  "properties": {
    "description": {
      "type": "string",
      "title": "Description",
      "ui": {
        "widget": "textarea",
        "multiline": true,
        "rows": 6
      }
    },
    "temperature": {
      "type": "number",
      "minimum": 0,
      "maximum": 100,
      "ui": {
        "presentation": "slider"
      }
    },
    "status": {
      "type": "string",
      "enum": ["active", "inactive", "pending"],
      "ui": {
        "presentation": "radio"
      }
    }
  }
}
```

### Supported UI Properties

| Property | Values | Description |
|----------|--------|-------------|
| ui.widget | 'text', 'textarea', 'select', 'checkbox', 'radio', 'switch', 'slider', etc. | Explicitly sets the input widget |
| ui.multiline | Boolean | For string fields, renders a textarea |
| ui.presentation | 'radio', 'switch', 'slider' | Alternate presentation for enum/boolean/number fields |
| ui.rows | Number | For textareas, sets the number of visible rows |

## Field Type Mapping

The form generator automatically selects appropriate input types based on schema properties:

| Schema Property | Form Field |
|-----------------|------------|
| type: 'string' | Text input |
| type: 'string', format: 'email' | Email input |
| type: 'string', format: 'uri' | URL input |
| type: 'string', format: 'date-time' | DateTime input |
| type: 'string', format: 'password' | Password input |
| type: 'string', enum: [...] | Select dropdown |
| type: 'string', ui.multiline: true | Textarea |
| type: 'number' or 'integer' | Number input |
| type: 'number', min/max + ui.presentation: 'slider' | Slider input |
| type: 'boolean' | Checkbox |
| type: 'boolean', ui.presentation: 'switch' | Switch toggle |

## Example Code

You can find a complete example of the Schema Form Generator in action at:
`/src/components/examples/SchemaFormExample.jsx`

This example demonstrates:
- Generating a form from a schema
- Handling form submission
- Form validation
- Customizing form appearance
- Displaying submission results

## Best Practices

1. **Keep schemas focused**: Design schemas around specific data models rather than UI layouts
2. **Use meaningful titles**: Set `title` and `description` in your schema for better field labels
3. **Provide examples**: Add `example` values to properties for helpful placeholders
4. **Set defaults**: Include `default` values where appropriate
5. **Centralize schemas**: Reuse the same schema definitions used by your API validation
6. **Use UI hints**: Add UI-specific hints via the `ui` object for fine-tuned control
7. **Add field validation**: Ensure schema includes validation rules (min/max, pattern, etc.)
8. **Create wrapper components**: For common form patterns, create specialized wrappers

## Troubleshooting

### Form doesn't render correctly
- Ensure your schema follows the JSON Schema standard
- Check that required properties have the correct type
- Verify the schema has a properties object

### Validation doesn't work
- Confirm that the schema includes validation rules
- Check that required fields are listed in the schema's required array
- Ensure format, pattern, minimum/maximum values are correctly specified

### Custom field component issues
- Verify the component is correctly receiving and using props
- Ensure the component is properly integrated with React Hook Form's Controller

## Contributing

To extend the Schema Form Generator:

1. Add new field type mappings in `determineFieldType()` function
2. Create new render functions for special input types
3. Add support for additional JSON Schema features
4. Enhance UI control options through the ui property extension