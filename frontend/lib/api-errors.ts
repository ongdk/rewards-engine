type ApiErrorPayload = {
  error?: string;
};

export type ApiClientError = {
  status?: number;
  error: unknown;
};

export function toApiClientError(error: unknown, response?: Response): ApiClientError {
  return {
    status: response?.status,
    error,
  };
}

export function getErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
) {
  if (typeof error === "object" && error !== null && "error" in error) {
    const nested = (error as ApiClientError).error;
    if (nested !== error) {
      return getErrorMessage(nested, fallback);
    }
  }

  if (typeof error === "string") {
    return error;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "error" in error &&
    typeof (error as ApiErrorPayload).error === "string"
  ) {
    return (error as ApiErrorPayload).error ?? fallback;
  }

  return fallback;
}
