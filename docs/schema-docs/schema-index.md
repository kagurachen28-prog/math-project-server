# Schema Documentation Index

*Generated on: 2025-04-23*

## Available Schemas

| Schema Name | Description | Required Fields | Details |
|-------------|-------------|-----------------|--------|
| Competition Details Schema | 竞赛描述表 | None | [View Details](./details/competition_details_schema.md) |
| Competition Rule Schema | 竞赛评分规则定义 | None | [View Details](./details/competition_rule_schema.md) |
| Competition Tables Schema | 竞赛系统表结构定义 | None | [View Details](./details/competition_tables_schema.md) |
| Exam Ai Generated Schema | AI生成考试表结构定义 | None | [View Details](./details/exam_ai_generated_schema.md) |
| Exam Mock Schema | 模拟考试表结构定义 | None | [View Details](./details/exam_mock_schema.md) |
| Exam Official Schema | 正式考试表结构定义 | None | [View Details](./details/exam_official_schema.md) |
| Exam Problems Schema | 考试-题目映射表结构定义 | None | [View Details](./details/exam_problems_schema.md) |
| Exam Result Schema | 考试结果表结构定义 | None | [View Details](./details/exam_result_schema.md) |
| Problems Schema | 增强型题目库表结构（完全兼容标准化试题Schema） | None | [View Details](./details/problems_schema.md) |
| User Schema | 用户表结构定义 | None | [View Details](./details/user_schema.md) |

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
