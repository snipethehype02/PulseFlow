import "dotenv/config";
import { buildApp } from "./app.js";

const port = parseInt(process.env["PORT"] ?? "3000", 10);
const host = process.env["HOST"] ?? "127.0.0.1";

const app = await buildApp();

try {
  await app.listen({ port, host });
  app.log.info(`PulseFlow API running on http://${host}:${port}`);
  app.log.info(`API docs: http://${host}:${port}/docs`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
