import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/toast";
import { AiChatWidget } from "./AiChatWidget";
import { AiChatMessageBubble } from "./AiChatMessageBubble";

const api = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  send: vi.fn(),
}));
vi.mock("@/features/ai-chat/ai-chat.service", () => ({
  listConversations: api.list,
  getConversation: api.get,
  sendChatMessage: api.send,
}));

const auth = vi.hoisted(() => ({ role: "EMPLOYER" }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "u1", name: "Lan Tran", role: auth.role } }),
}));

// jsdom has no layout, so it doesn't implement scrollIntoView.
Element.prototype.scrollIntoView = vi.fn();

const renderWidget = (path: string) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <AiChatWidget />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
};

const ask = async (question: string) => {
  fireEvent.click(screen.getByRole("button", { name: /open ai assistant/i }));
  const input = await screen.findByRole("textbox");
  fireEvent.change(input, { target: { value: question } });
  fireEvent.click(screen.getByRole("button", { name: /^send$/i }));
};

describe("AiChatWidget", () => {
  afterEach(() => {
    vi.clearAllMocks();
    auth.role = "EMPLOYER";
  });

  const reply = {
    conversationId: "c1",
    answer: "ok",
    confidence: 0.5,
    sources: [],
  };

  it("sends the open application as context on the Application Workspace page", async () => {
    api.list.mockResolvedValue([]);
    api.send.mockResolvedValue(reply);
    renderWidget("/employer-dashboard/applications/app-42");

    await ask("What is the status of this application?");

    await waitFor(() =>
      expect(api.send).toHaveBeenCalledWith(
        "What is the status of this application?",
        "app-42",
        undefined
      )
    );
  });

  it("sends no application context elsewhere", async () => {
    api.list.mockResolvedValue([]);
    api.send.mockResolvedValue(reply);
    renderWidget("/jobs");

    await ask("What is the remote hiring policy?");

    await waitFor(() =>
      expect(api.send).toHaveBeenCalledWith(
        "What is the remote hiring policy?",
        undefined,
        undefined
      )
    );
  });

  it("does not attach an application for a non-employer on that URL", async () => {
    auth.role = "TALENT";
    api.list.mockResolvedValue([]);
    api.send.mockResolvedValue(reply);
    renderWidget("/employer-dashboard/applications/app-42");

    await ask("hello");

    await waitFor(() =>
      expect(api.send).toHaveBeenCalledWith("hello", undefined, undefined)
    );
  });

  it("continues the most recent conversation after a reload", async () => {
    api.list.mockResolvedValue([
      { id: "c-latest", title: "t", createdAt: "", updatedAt: "" },
    ]);
    api.get.mockResolvedValue({
      id: "c-latest",
      title: "t",
      createdAt: "",
      updatedAt: "",
      turns: [
        {
          id: "turn-1",
          question: "Earlier question",
          answer: "Earlier answer",
          confidence: 1,
          sources: [],
          applicationId: null,
          createdAt: "",
        },
      ],
    });
    api.send.mockResolvedValue({ ...reply, conversationId: "c-latest" });
    renderWidget("/jobs");

    fireEvent.click(screen.getByRole("button", { name: /open ai assistant/i }));
    expect(await screen.findByText("Earlier answer")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Follow-up" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^send$/i }));

    await waitFor(() =>
      expect(api.send).toHaveBeenCalledWith("Follow-up", undefined, "c-latest")
    );
  });
});

describe("AiChatMessageBubble", () => {
  it("lists each source once", () => {
    render(
      <AiChatMessageBubble
        answer="Yes."
        question="Q"
        sources={[
          "Knowledge: GUEST_USER_STORIES.md",
          "Knowledge: GUEST_USER_STORIES.md",
          "Application data: app-1",
        ]}
      />
    );
    expect(
      screen.getByText(
        "Sources: Knowledge: GUEST_USER_STORIES.md · Application data: app-1"
      )
    ).toBeInTheDocument();
  });
});
