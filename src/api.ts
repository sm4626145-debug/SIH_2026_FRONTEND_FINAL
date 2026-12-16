export type ApiRole =
  | "CANDIDATE"
  | "INDUSTRY"
  | "ACADEMICIAN"
  | "INSTITUTION"
  | "ADMIN";

export type ApiUser = {
  id: string;
  name: string;
  email: string;
  role: ApiRole;
  status: "ACTIVE" | "PENDING" | "SUSPENDED";
  profile: Record<string, unknown> | null;
  createdAt: string;
};

type ApiErrorResponse = {
  error?: {
    code?: string;
    message?: string;
    details?: { field: string; message: string }[];
  };
};

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`/api${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  const text = await response.text();
  const payload: unknown = text ? JSON.parse(text) : undefined;

  if (!response.ok) {
    const errorPayload = payload as ApiErrorResponse | undefined;
    const apiMessage =
      errorPayload?.error?.message ?? "The request could not be completed.";
    const details = errorPayload?.error?.details;
    const message = Array.isArray(details) && details.length > 0
      ? `${apiMessage} ${details.map((detail) => `${detail.field}: ${detail.message}`).join("; ")}`
      : apiMessage;
    throw new ApiRequestError(
      message,
      response.status,
      errorPayload?.error?.code,
    );
  }

  return payload as T;
}
