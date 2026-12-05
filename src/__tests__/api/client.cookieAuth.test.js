import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockAxiosPost = vi.fn();
const mockAxiosGet = vi.fn();

vi.mock("axios", async () => {
  const actual = await vi.importActual("axios");
  return {
    ...actual,
    default: {
      ...actual.default,
      post: (...args) => mockAxiosPost(...args),
      get: (...args) => mockAxiosGet(...args),
    },
  };
});

function response(config, status, data) {
  if (status >= 200 && status < 300) {
    return Promise.resolve({ data, status, statusText: "", headers: {}, config });
  }
  const error = new Error(`Request failed with status code ${status}`);
  error.config = config;
  error.response = { data, status, statusText: "", headers: {}, config };
  return Promise.reject(error);
}

describe("client.js cookie authentication", () => {
  let client;

  beforeEach(async () => {
    vi.resetModules();
    vi.stubEnv("VITE_COOKIE_AUTH", "true");
    mockAxiosPost.mockReset();
    mockAxiosGet.mockReset();
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("glass_cookie_session", "1");
    ({ default: client } = await import("../../api/client"));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refreshes without a local refresh token and retries using cookie credentials", async () => {
    let protectedCalls = 0;
    client.defaults.adapter = (config) => {
      protectedCalls += 1;
      if (protectedCalls === 1) return response(config, 401, { message: "Unauthorized" });
      expect(config.headers.Authorization).toBeUndefined();
      return response(config, 200, { data: { ok: true } });
    };
    mockAxiosPost
      .mockImplementationOnce((url, payload, config) =>
        response(config, 200, { data: { userId: "user-1" } }),
      );

    await client.get("/members/me");

    expect(mockAxiosPost).toHaveBeenCalledTimes(1);
    const [url, payload, config] = mockAxiosPost.mock.calls[0];
    expect(url).toContain("/auth/token/refresh");
    expect(payload).toEqual({});
    expect(config).toEqual(
      expect.objectContaining({
        withCredentials: true,
        withXSRFToken: true,
      }),
    );
    expect(localStorage.getItem("accessToken")).toBeNull();
    expect(localStorage.getItem("refreshToken")).toBeNull();
  });

  it("does not retry cookie refresh after a CSRF failure without a backend recovery endpoint", async () => {
    client.defaults.adapter = (config) => response(config, 401, { message: "Unauthorized" });
    mockAxiosPost.mockImplementationOnce((url, payload, config) =>
      response(config, 403, { message: "Invalid CSRF token" }),
    );

    await expect(client.get("/members/me")).rejects.toMatchObject({
      response: { status: 403 },
    });

    expect(mockAxiosPost).toHaveBeenCalledTimes(1);
    expect(mockAxiosGet).not.toHaveBeenCalled();
    expect(localStorage.getItem("glass_cookie_session")).toBe("1");
  });

  it("does not replay a refresh after an uncertain server error", async () => {
    client.defaults.adapter = (config) => response(config, 401, { message: "Unauthorized" });
    mockAxiosPost.mockImplementation((url, payload, config) =>
      response(config, 503, { message: "Temporarily unavailable" }),
    );

    await expect(client.get("/members/me")).rejects.toMatchObject({
      response: { status: 503 },
    });

    expect(mockAxiosPost).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("glass_cookie_session")).toBe("1");
  });
});
