import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { bootstrapCsrfToken, getMe, getCommunities } = vi.hoisted(() => ({
  bootstrapCsrfToken: vi.fn(),
  getMe: vi.fn(),
  getCommunities: vi.fn(),
}));
let useAuth;

vi.mock("../../api/client", () => ({
  COOKIE_AUTH_ENABLED: true,
  bootstrapCsrfToken,
  setSessionRestoring: vi.fn(),
  default: { get: vi.fn() },
}));

vi.mock("../../api/members", () => ({
  getMe,
  completeOnboarding: vi.fn(),
}));

vi.mock("../../api/communityList", () => ({
  fetchCompleteMyCommunityList: getCommunities,
}));

function Probe() {
  const { user, token, loading, sessionVerified, sessionStatus, logout } = useAuth();
  return (
    <div>
      <button onClick={logout}>logout</button>
      <span data-testid="user-id">{user?.id ?? "none"}</span>
      <span data-testid="token">{token ?? "none"}</span>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="verified">{String(sessionVerified)}</span>
      <span data-testid="status">{sessionStatus}</span>
    </div>
  );
}

describe("AuthContext cookie session restore", () => {
  let AuthProvider;

  beforeEach(async () => {
    vi.resetModules();
    bootstrapCsrfToken.mockReset().mockResolvedValue(undefined);
    getMe.mockReset().mockResolvedValue({
      data: { data: { id: "user-1", email: "member@example.com", platformRole: "USER" } },
    });
    getCommunities.mockReset().mockResolvedValue([]);
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("glass_cookie_session", "1");
    ({ AuthProvider, useAuth } = await import("../../store/AuthContext"));
  });

  it("bootstraps CSRF and verifies cookie sessions without restoring bearer tokens", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("loading").textContent).toBe("false"));

    expect(bootstrapCsrfToken).toHaveBeenCalledTimes(1);
    expect(getMe).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("user-id").textContent).toBe("user-1");
    expect(screen.getByTestId("token").textContent).toBe("cookie-session");
    expect(screen.getByTestId("verified").textContent).toBe("true");
    expect(screen.getByTestId("status").textContent).toBe("verified");
    expect(localStorage.getItem("accessToken")).toBeNull();
    expect(localStorage.getItem("refreshToken")).toBeNull();
  });

  it("does not restore a cookie session after logout wins an in-flight hydration", async () => {
    let resolveMe;
    getMe.mockReturnValue(new Promise((resolve) => {
      resolveMe = resolve;
    }));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(getMe).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "logout" }));
    await waitFor(() => expect(localStorage.getItem("glass_cookie_session")).toBeNull());

    await act(async () => {
      resolveMe({
        data: { data: { id: "user-1", email: "member@example.com", platformRole: "USER" } },
      });
    });
    await waitFor(() => expect(screen.getByTestId("loading").textContent).toBe("false"));

    expect(screen.getByTestId("user-id").textContent).toBe("none");
    expect(screen.getByTestId("verified").textContent).toBe("false");
    expect(screen.getByTestId("status").textContent).toBe("invalid");
  });
});
