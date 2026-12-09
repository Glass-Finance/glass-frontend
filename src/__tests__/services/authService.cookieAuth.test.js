import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPost } = vi.hoisted(() => ({ mockPost: vi.fn() }));

vi.mock("../../api/client", () => ({
  COOKIE_AUTH_ENABLED: true,
  default: { post: mockPost },
}));

import {
  login,
  logout,
  storeAuthSession,
  verifyMfaRecoveryCodeLogin,
} from "../../services/authService";

describe("authService cookie authentication", () => {
  beforeEach(() => {
    mockPost.mockReset();
    localStorage.clear();
    mockPost.mockResolvedValue({ data: { data: { userId: "user-1" } } });
  });

  it("requests cookie auth when password login completes", async () => {
    await login({ email: "member@example.com", password: "pass" });

    expect(mockPost).toHaveBeenCalledWith(
      "/auth/login",
      expect.objectContaining({ email: "member@example.com", cookieAuth: true }),
    );
  });

  it("requests cookie auth on MFA recovery completion", async () => {
    await verifyMfaRecoveryCodeLogin({ challengeToken: "challenge", recoveryCode: "code" });

    expect(mockPost).toHaveBeenCalledWith(
      "/auth/mfa/recovery-code/verify-login",
      expect.objectContaining({ challengeToken: "challenge", cookieAuth: true }),
    );
  });

  it("stores only the cookie-session marker and logs out without a local refresh token", async () => {
    storeAuthSession({ userId: "user-1", email: "member@example.com" });

    expect(localStorage.getItem("glass_cookie_session")).toBe("1");
    expect(localStorage.getItem("accessToken")).toBeNull();
    expect(localStorage.getItem("refreshToken")).toBeNull();

    await logout();

    expect(mockPost).toHaveBeenCalledWith("/auth/logout", {});
  });
});
