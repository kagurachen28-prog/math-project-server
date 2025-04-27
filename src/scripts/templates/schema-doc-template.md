# {{schemaTitle}}

**Version:** {{schemaVersion}}  
**Category:** {{category}}  
**Generated:** {{generatedDate}}

## Description

{{schemaDescription}}

## Properties

{{#if properties.length}}
| Property | Type | Required | Description |
|----------|------|----------|-------------|
{{#each properties}}
| `{{name}}` | {{type}} | {{#if required}}Yes{{else}}No{{/if}} | {{description}} |
{{/each}}
{{else}}
This schema doesn't define any properties.
{{/if}}

## Detailed Property Information

{{#each properties}}
### `{{name}}`

- **Type:** {{type}}
- **Required:** {{#if required}}Yes{{else}}No{{/if}}
- **Description:** {{description}}
{{#if constraints.length}}
- **Constraints:** 
  {{#each constraints}}
  - {{this}}
  {{/each}}
{{/if}}
- **Example:** `{{example}}`

{{#if nested}}
#### Nested Properties

| Property | Type | Required | Description |
|----------|------|----------|-------------|
{{#each nested}}
| `{{name}}` | {{type}} | {{#if required}}Yes{{else}}No{{/if}} | {{description}} |
{{/each}}

{{/if}}

{{#if arrayItemsNested}}
#### Array Items (Type: {{arrayItems}})

| Property | Type | Required | Description |
|----------|------|----------|-------------|
{{#each arrayItemsNested}}
| `{{name}}` | {{type}} | {{#if required}}Yes{{else}}No{{/if}} | {{description}} |
{{/each}}

{{/if}}

{{/each}}

## Schema Validation Example

```javascript
const Ajv = require('ajv');
const ajv = new Ajv({ allErrors: true });

// Load the schema
const schema = require('../data/schema/{{schemaName}}.json');
const validate = ajv.compile(schema);

// Example data object
const data = {
  // Your data matching the schema
};

// Validate data
const isValid = validate(data);
if (!isValid) {
  console.error('Validation errors:', validate.errors);
} else {
  console.log('Data is valid!');
}
```

## Related Schemas

{{#each relatedSchemas}}
- [{{name}}]({{filename}}) - {{description}}
{{/each}}

---

*This documentation was automatically generated from the JSON Schema definition.*