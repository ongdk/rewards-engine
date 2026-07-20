import 'dotenv/config';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT ?? 4001);

async function main(): Promise<void> {
  const app = createApp();

  app.listen(PORT, () => {
    console.log(`Rewards engine listening on http://localhost:${PORT}`);
    console.log(`Swagger UI: http://localhost:${PORT}/api-docs`);
    console.log(`OpenAPI spec: http://localhost:${PORT}/openapi.json`);
  });
}

main().catch((err) => {
  console.error('Failed to start server', err);
  process.exit(1);
});
