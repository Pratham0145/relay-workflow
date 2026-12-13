import { createHttpApi } from "./api/httpApi";
import type { NodraApi } from "./api/types";
import { mockApi } from "./mock/mockApi";

/**
 * Single switch between the real backend and the local mock:
 *   VITE_API_BASE_URL set            -> FastAPI backend
 *   VITE_USE_MOCK_API=true            -> local mock (services/mock)
 * The local FastAPI backend is the default for a standard Nodra installation.
 * Nothing else in the app imports from services/mock.
 */
const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000").trim();
const forceMock = import.meta.env.VITE_USE_MOCK_API === "true";

export const usingMockApi = forceMock;
export const apiBaseUrl = usingMockApi ? null : baseUrl;
export const api: NodraApi = usingMockApi ? mockApi : createHttpApi(baseUrl);

export { ApiError } from "./api/types";
export type { NodraApi } from "./api/types";
