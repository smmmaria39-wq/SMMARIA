// SMMARIA Social Tools — backend connection
// Replace this placeholder when your backend is deployed.
export const SOCIAL_TOOLS_BACKEND_URL =
    "https://YOUR-SOCIAL-TOOLS-BACKEND-URL";

const API_BASE_URL = SOCIAL_TOOLS_BACKEND_URL.replace(/\\/+$/, "");

export function getSocialAuthToken() {
    return localStorage.getItem("smmmaria_token") || "";
}

export async function socialApi(endpoint, options = {}) {
    if (!/^https?:\\/\\//.test(SOCIAL_TOOLS_BACKEND_URL) ||
        SOCIAL_TOOLS_BACKEND_URL.includes("YOUR-SOCIAL-TOOLS-BACKEND-URL")) {
        throw new Error("Please configure your Social Tools backend URL.");
    }

    const token = getSocialAuthToken();
    const headers = { "Content-Type": "application/json", ...options.headers };
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(
        `${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`,
        { ...options, headers }
    );

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
        ? await response.json()
        : await response.text();

    if (!response.ok) {
        throw new Error(data?.message || `API request failed: ${response.status}`);
    }
    return data;
}

export const socialApiGet = endpoint => socialApi(endpoint);
export const socialApiPost = (endpoint, body) =>
    socialApi(endpoint, { method: "POST", body: JSON.stringify(body) });
export const socialApiPatch = (endpoint, body) =>
    socialApi(endpoint, { method: "PATCH", body: JSON.stringify(body) });
export const socialApiDelete = endpoint =>
    socialApi(endpoint, { method: "DELETE" });
