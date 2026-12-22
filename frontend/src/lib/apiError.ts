/** Error text from an API error (ninja's HttpError → { detail }). */
export const apiErrorText = (error: unknown, fallback: string) => {
  const data = (error as { response?: { data?: { detail?: unknown; error?: unknown } } })?.response?.data;
  const msg = data?.detail ?? data?.error;
  return typeof msg === "string" && msg ? msg : fallback;
};
