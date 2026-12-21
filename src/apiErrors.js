export const API_ERROR_KEYS = Object.freeze({
  invalid_credentials: "apiErrors.invalidCredentials",
  user_already_exists: "apiErrors.userAlreadyExists",
  authentication_required: "apiErrors.authenticationRequired",
  admin_required: "apiErrors.adminRequired",
  unsupported_file_type: "apiErrors.unsupportedFileType",
  file_too_large: "apiErrors.fileTooLarge",
  invalid_image: "apiErrors.invalidImage",
  image_processing_failed: "apiErrors.imageProcessingFailed",
  empty_file: "apiErrors.emptyFile",
  missing_file: "apiErrors.missingFile",
  labels_required: "apiErrors.labelsRequired",
  labels_limit_exceeded: "apiErrors.labelsLimitExceeded",
  image_classification_failed: "apiErrors.imageClassificationFailed",
  server_busy: "apiErrors.serverBusy",
  hibp_unavailable: "apiErrors.hibpUnavailable",
  email_service_unavailable: "apiErrors.emailServiceUnavailable",
  rate_limit_exceeded: "apiErrors.rateLimitExceeded",
  send_order_first: "apiErrors.sendOrderFirst",
  demo_capacity_reached: "apiErrors.demoCapacityReached",
  validation_error: "apiErrors.validationError",
  bad_request: "apiErrors.badRequest",
  forbidden: "apiErrors.forbidden",
  not_found: "apiErrors.notFound",
  method_not_allowed: "apiErrors.methodNotAllowed",
  http_error: "apiErrors.httpError",
  internal_error: "apiErrors.internalError",
});

// Client-side failures that never reach the backend error contract.
export const REQUEST_TIMEOUT_KEY = "apiErrors.timeout";

export function resolveApiErrorKey(errorCode, fallbackKey) {
  if (typeof errorCode !== "string" || !Object.hasOwn(API_ERROR_KEYS, errorCode)) {
    return fallbackKey;
  }
  return API_ERROR_KEYS[errorCode];
}

/**
 * Translate a failed apiRequest into user-facing copy. Backend `detail` text is
 * never shown; only the stable `error_code` is mapped. `networkKey` lets a demo
 * keep its own "cannot reach the server" wording.
 */
export function getRequestErrorMessage(error, t, fallbackKey, networkKey = fallbackKey) {
  if (error?.kind === "timeout") return t(REQUEST_TIMEOUT_KEY);
  if (error?.kind === "network") return t(networkKey);
  return t(resolveApiErrorKey(error?.data?.error_code, fallbackKey));
}
