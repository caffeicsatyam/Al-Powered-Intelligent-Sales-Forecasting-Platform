import axios from "axios";

export const TOKEN_STORAGE_KEY = "salesgenie.accessToken";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000",
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.request.use((config) => {
  const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      window.localStorage.getItem(TOKEN_STORAGE_KEY)
    ) {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.dispatchEvent(new Event("salesgenie:unauthorized"));
    }
    return Promise.reject(error);
  },
);

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail: unknown = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (error.response?.status === 404) {
      return "This feature is not available on the connected API yet.";
    }
    if (error.message === "Network Error") {
      return "Could not reach the API. Check the server and VITE_API_BASE_URL.";
    }
    return error.message || "The request failed.";
  }
  return error instanceof Error ? error.message : "The request failed.";
}
