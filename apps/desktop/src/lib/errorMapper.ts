import type { TFunction } from "i18next";
import { ApiError } from "./apiClient";

/**
 * Maps API HTTP status codes and machine-readable error codes to friendly,
 * localized user-facing messages (never exposes stack traces or PHI).
 */
export function mapApiErrorToMessage(err: unknown, t: TFunction): string {
  if (err instanceof ApiError) {
    switch (err.statusCode) {
      case 401:
        return t("errors.unauthenticated", { ns: "common" });
      case 403:
        return t("errors.forbidden", { ns: "common" });
      case 404:
        return t("errors.notFound", { ns: "common" });
      case 409:
        if (err.code === "TOKEN_EXPIRED") {
          return t("codeExpired", { ns: "reception" });
        }
        if (err.code === "TOKEN_ALREADY_USED") {
          return t("errors.tokenAlreadyUsed", { ns: "common" });
        }
        if (err.code === "STALE_VERSION") {
          return t("errors.staleVersion", { ns: "common" });
        }
        return t("slotUnavailable", { ns: "reception" });
      case 422:
        return t("errors.validation", { ns: "common" });
      case 503:
        return t("errors.adapterUnavailable", { ns: "common" });
      default:
        return t("error", { ns: "common" });
    }
  }

  if (err instanceof TypeError) {
    return t("errors.networkUnavailable", { ns: "common" });
  }

  return t("error", { ns: "common" });
}

export function isNetworkUnavailableError(err: unknown): boolean {
  return err instanceof TypeError;
}
