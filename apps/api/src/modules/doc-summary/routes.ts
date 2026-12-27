import type { FastifyPluginAsync } from "fastify";
import { analyzeMedicalText, extractDocumentText } from "./summarizer.js";

/**
 * Isolated document & prescription summarizer route.
 * Kept self-contained so it can be removed cleanly without affecting any other module.
 */
export const docSummaryRoutes: FastifyPluginAsync = async (app) => {
  app.post(
    "/analyze",
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ["doc-summary"],
        summary: "Extract and summarize an uploaded prescription or hospital file in plain language",
        security: [{ bearerAuth: [] }],
        body: {
          type: "object",
          required: ["fileName", "contentBase64"],
          properties: {
            fileName: { type: "string", minLength: 1, maxLength: 200 },
            mimeType: { type: "string", maxLength: 120 },
            contentBase64: { type: "string", minLength: 1 },
            locale: { type: "string", enum: ["en-IN", "gu-IN", "hi-IN"] },
          },
        },
      },
    },
    async (req, reply) => {
      const body = req.body as {
        fileName: string;
        mimeType?: string;
        contentBase64: string;
        locale?: string;
      };

      try {
        const text = await extractDocumentText(body);
        if (!text) {
          return reply.status(422).send({
            code: "NO_READABLE_TEXT",
            message: "No readable text was found in this file.",
            correlationId: req.id,
          });
        }
        return analyzeMedicalText({
          fileName: body.fileName,
          text,
          locale: body.locale,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to read file";
        if (msg === "EMPTY_FILE" || msg === "FILE_TOO_LARGE") {
          return reply.status(400).send({
            code: msg,
            message:
              msg === "FILE_TOO_LARGE"
                ? "File exceeds the 8 MB limit."
                : "Uploaded file is empty.",
            correlationId: req.id,
          });
        }
        return reply.status(422).send({
          code: "UNREADABLE_FILE",
          message: "Could not read this file format. Try a PDF, PNG/JPG image, or TXT file.",
          correlationId: req.id,
        });
      }
    }
  );
};
