import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PostJobSuccessPage } from "./PostJobSuccessPage";
import { confirmSession } from "@/features/billing/billing.service";

vi.mock("@/features/billing/billing.service");

const renderAt = (url: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[url]}>
        <PostJobSuccessPage />
      </MemoryRouter>
    </QueryClientProvider>
  );

beforeEach(() => vi.clearAllMocks());

describe("PostJobSuccessPage (PB43 AC04 / PB44)", () => {
  it("says the job is live when confirm-session reports ACTIVE (verified company auto-approved)", async () => {
    vi.mocked(confirmSession).mockResolvedValue({
      success: true,
      jobId: "j1",
      status: "ACTIVE",
    });
    renderAt("/post-job/success?session_id=cs_test_1");
    expect(
      await screen.findByRole("heading", {
        name: /your job is live|đã được đăng/i,
      })
    ).toBeInTheDocument();
    expect(confirmSession).toHaveBeenCalledWith("cs_test_1");
  });

  it("says the job is under review when confirm-session reports PENDING_REVIEW", async () => {
    vi.mocked(confirmSession).mockResolvedValue({
      success: true,
      jobId: "j1",
      status: "PENDING_REVIEW",
    });
    renderAt("/post-job/success?session_id=cs_test_2");
    expect(
      await screen.findByText(/under review|đang được duyệt/i)
    ).toBeInTheDocument();
  });

  it("does not claim success when the payment cannot be confirmed", async () => {
    vi.mocked(confirmSession).mockRejectedValue(
      new Error("Checkout session is not paid")
    );
    renderAt("/post-job/success?session_id=cs_test_3");
    expect(
      await screen.findByRole("heading", {
        name: /confirming your payment|đang xác nhận/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/thanks for your submission|cảm ơn bạn/i)
    ).not.toBeInTheDocument();
  });
});
