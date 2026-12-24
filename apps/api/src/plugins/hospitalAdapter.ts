import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";
import { createHospitalAdapter } from "../modules/hospital-adapter/index.js";
import type { IHospitalAdapter } from "../modules/hospital-adapter/index.js";

declare module "fastify" {
  interface FastifyInstance {
    hospitalAdapter: IHospitalAdapter;
  }
}

const hospitalAdapterPlugin: FastifyPluginAsync = fp(async (app) => {
  const adapter = createHospitalAdapter();

  // Check availability at startup — log a warning if unreachable, don't crash
  const available = await adapter.isAvailable();
  if (!available) {
    app.log.warn(
      { sourceSystem: adapter.sourceSystem },
      "Hospital adapter unavailable at startup — will retry on each request. " +
      "If using real hospital DB, check HOSPITAL_DB_URL and network access."
    );
  } else {
    app.log.info({ sourceSystem: adapter.sourceSystem }, "Hospital adapter connected");
  }

  app.decorate("hospitalAdapter", adapter);
});

export { hospitalAdapterPlugin };
