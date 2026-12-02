import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FILIPINO_ENABLED, QUESTIONS } from "@/lib/riasec/questions";
import { useAssessmentStore } from "@/store/useAssessmentStore";

import { FocusBar } from "./focus-bar";

const push = vi.hoisted(() => vi.fn());
const pathname = vi.hoisted(() => ({ current: "/assessment" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => pathname.current,
}));

describe("FocusBar start over", () => {
  beforeEach(() => {
    useAssessmentStore.getState().reset();
    push.mockClear();
    pathname.current = "/assessment";
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  function seedSession() {
    const { setProfile, setAnswer } =
      useAssessmentStore.getState();
    setProfile({ nickname: "MARI", gradeLevel: "12" });
    setAnswer(QUESTIONS[0]!.id, { trait: QUESTIONS[0]!.trait, value: 1 });
  }

  it("confirming wipes profile, and answers, then routes to the start", () => {
    seedSession();
    render(<FocusBar />);

    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    const dialog = screen.getByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm" }));

    const state = useAssessmentStore.getState();
    expect(state.answers).toEqual({});
    expect(state.profile.nickname).toBe("");
    expect(state.profile.gradeLevel).toBeNull();
    expect(push).toHaveBeenCalledExactlyOnceWith("/assessment/profile");
  });

  it("closing the dialog leaves the session untouched", () => {
    seedSession();
    render(<FocusBar />);

    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    const dialog = screen.getByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));

    const state = useAssessmentStore.getState();
    expect(state.profile.nickname).toBe("MARI");
    expect(Object.keys(state.answers)).toHaveLength(1);
    expect(push).not.toHaveBeenCalled();
  });

  it("is absent on Profile Setup, present on the quiz", () => {
    pathname.current = "/assessment/profile";
    const { rerender } = render(<FocusBar />);
    expect(
      screen.queryByRole("button", { name: "Start over" }),
    ).toBeNull();

    pathname.current = "/assessment";
    rerender(<FocusBar />);
    expect(
      screen.getByRole("button", { name: "Start over" }),
    ).toBeInTheDocument();
  });

  it("start over and exit are icon-only buttons named by aria-label", () => {
    render(<FocusBar />);
    for (const name of ["Start over", "Exit to home"]) {
      expect(screen.getByRole("button", { name }).textContent).toBe("");
    }
  });

  it("the wordmark asks before leaving the quiz", () => {
    seedSession();
    render(<FocusBar />);

    fireEvent.click(screen.getByRole("link", { name: "Go to AlignEd home" }));
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText("Take a break?")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Exit to home" }));
    expect(push).toHaveBeenCalledExactlyOnceWith("/");
  });

  it("the wordmark goes straight home from Profile Setup", () => {
    pathname.current = "/assessment/profile";
    render(<FocusBar />);

    fireEvent.click(screen.getByRole("link", { name: "Go to AlignEd home" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it.runIf(!FILIPINO_ENABLED)(
    "the language toggle is hidden on Profile Setup and the quiz while Filipino is held back",
    () => {
      pathname.current = "/assessment/profile";
      const { rerender } = render(<FocusBar />);
      expect(screen.queryByLabelText(/^Language:/)).toBeNull();

      pathname.current = "/assessment";
      rerender(<FocusBar />);
      expect(screen.queryByLabelText(/^Language:/)).toBeNull();
    },
  );

  it.runIf(FILIPINO_ENABLED)("the language toggle is on Profile Setup and the quiz, and switches the language", () => {
    pathname.current = "/assessment/profile";
    const { rerender } = render(<FocusBar />);
    const profileButton = screen.getByLabelText(
      "Language: English. Switch to Filipino",
    );

    fireEvent.click(profileButton);
    expect(useAssessmentStore.getState().language).toBe("fil");

    pathname.current = "/assessment";
    rerender(<FocusBar />);
    expect(
      screen.getByLabelText("Language: Filipino. Switch to English"),
    ).toBeInTheDocument();
  });

  it("the language toggle is absent elsewhere", () => {
    pathname.current = "/results";
    render(<FocusBar />);
    expect(screen.queryByLabelText(/^Language:/)).toBeNull();
  });
});
