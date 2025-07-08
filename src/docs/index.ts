import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { readFileSync } from 'fs';
import { join } from 'path';

const router = express.Router();

// 加载OpenAPI规范
let openapiSpec: any;
try {
  openapiSpec = JSON.parse(
    readFileSync(join(__dirname, '../../dist/openapi.json'), 'utf8')
  );
} catch (error) {
  console.warn('OpenAPI spec not found. Run npm run bundle:api to generate it.');
  openapiSpec = {
    openapi: '3.0.0',
    info: {
      title: 'Math Project API',
      version: '1.0.0',
      description: 'API documentation will be available after running npm run bundle:api'
    },
    paths: {}
  };
}

// Swagger UI
router.use('/swagger', swaggerUi.serve, swaggerUi.setup(openapiSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Math Project API Documentation'
}));

// ReDoc
router.get('/redoc', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Math Project API Documentation</title>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <link href="https://fonts.googleapis.com/css?family=Montserrat:300,400,700|Roboto:300,400,700" rel="stylesheet">
      </head>
      <body>
        <redoc spec-url='/api/docs/openapi.json'></redoc>
        <script src="https://cdn.jsdelivr.net/npm/redoc/bundles/redoc.standalone.js"></script>
      </body>
    </html>
  `);
});

// 提供OpenAPI JSON
router.get('/openapi.json', (req, res) => {
  res.json(openapiSpec);
});

// API文档首页
router.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Math Project API Documentation</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
          }
          h1 { color: #333; }
          .docs-links {
            list-style: none;
            padding: 0;
          }
          .docs-links li {
            margin: 10px 0;
          }
          .docs-links a {
            display: inline-block;
            padding: 10px 20px;
            background: #0066cc;
            color: white;
            text-decoration: none;
            border-radius: 5px;
          }
          .docs-links a:hover {
            background: #0052aa;
          }
        </style>
      </head>
      <body>
        <h1>Math Project API Documentation</h1>
        <p>Choose your preferred documentation format:</p>
        <ul class="docs-links">
          <li><a href="/api/docs/swagger">Swagger UI (Interactive)</a></li>
          <li><a href="/api/docs/redoc">ReDoc (Clean Layout)</a></li>
          <li><a href="/api/docs/openapi.json">OpenAPI Specification (JSON)</a></li>
        </ul>
      </body>
    </html>
  `);
});

export default router;