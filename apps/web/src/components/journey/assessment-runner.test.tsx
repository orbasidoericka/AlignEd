import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RAPID_ANSWER_THRESHOLD_MS } from "@/hooks/use-rapid-answer-guard";
import { QUESTIONS } from "@/lib/riasec/questions";
import { useAssessmentStore } from "@/store/useAssessmentStore";

import {
  ADVANCE_DELAY_MS,
  AssessmentRunner,
  INPUT_GUARD_MS,
} from "./assessment-runner";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

// The manager itself is covered in lib/sound; here we only care which sound
// each interaction asks for.
const playSound = vi.hoisted(() => vi.fn());
vi.mock("@/lib/sound/sound-manager", () => ({ playSound }));

function answerFirst(count: number, value = 1) {
  const { setAnswer } = useAssessmentStore.getState();
  for (const question of QUESTIONS.slice(0, count)) {
    setAnswer(question.id, { trait: question.trait, value });
  }
}

// Navigator cell for statement number n (1-based, as shown on screen).
const cell = (n: number) =>
  screen.getByRole("button", { name: new RegExp(`^Question ${n},`) });

const statement = (i: number) =>
  screen.getByRole("heading", { level: 1, name: QUESTIONS[i]!.text });

// Let the input guard lapse, then let the auto-advance fire.
function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

// jsdom never finishes the exit slide, so the previous statement can linger;
// always target the group named by the current statement.
function radio(questionIndex: number, name: RegExp) {
  const group = screen.getByRole("radiogroup", {
    name: QUESTIONS[questionIndex]!.text,
  });
  const match = Array.from(group.querySelectorAll("[role='radio']")).find(
    (el) => name.test(el.textContent ?? ""),
  );
  if (!match) throw new Error(`radio ${name} not found`);
  return match as HTMLElement;
}

describe("AssessmentRunner hardening", () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "performance", "queueMicrotask"],
    });
    useAssessmentStore.getState().reset();
    playSound.mockClear();
    push.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("names the answer group with the statement", () => {
    render(<AssessmentRunner />);
    expect(
      screen.getByRole("radiogroup", { name: QUESTIONS[0]!.text }),
    ).toBeInTheDocument();
  });

  it("shows statements and answers in Filipino without touching scoring", () => {
    render(<AssessmentRunner />);
    expect(statement(0)).toBeInTheDocument();

    // The language switch now lives in the FocusBar, outside this
    // component; here it only needs to react to the store.
    act(() => {
      useAssessmentStore.getState().setLanguage("fil");
    });
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Gusto kong magkumpuni o mag-ayos ng mga sasakyan.",
      }),
    ).toHaveAttribute("lang", "fil");
    expect(screen.getByRole("radio", { name: /Oo/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Hindi/ })).toBeInTheDocument();

    // Answering in Filipino records the same value on the same question id.
    wait(RAPID_ANSWER_THRESHOLD_MS + 10);
    fireEvent.click(screen.getByRole("radio", { name: /Oo/ }));
    expect(useAssessmentStore.getState().answers[QUESTIONS[0]!.id]).toEqual({
      trait: QUESTIONS[0]!.trait,
      value: 1,
    });
  });

  // jsdom has no matchMedia, so the runner reads as a phone: the numbers start
  // hidden, and a choice made with the toggle wins at every width.
  it("shows and hides only the numbers with the toggle", () => {
    render(<AssessmentRunner />);
    const panel = () => screen.getByRole("region", { name: "All questions" });
    const toggle = () => screen.getByRole("button", { name: "All questions" });

    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(panel()).toHaveClass("hidden");

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(panel()).toHaveClass("flex");
    expect(panel()).not.toHaveClass("hidden");

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(panel()).toHaveClass("hidden");
    expect(panel()).not.toHaveClass("lg:flex"); // chosen: hidden at every width
  });

  it("hides the numbers from the Hide button inside the panel too", () => {
    render(<AssessmentRunner />);
    fireEvent.click(screen.getByRole("button", { name: "All questions" }));
    const panel = screen.getByRole("region", { name: "All questions" });
    expect(panel).toHaveClass("flex");

    fireEvent.click(screen.getByRole("button", { name: "Hide question numbers" }));
    expect(panel).toHaveClass("hidden");
    expect(screen.getByRole("button", { name: "All questions" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("folds the numbers away after a jump on a phone, so the statement is in view", () => {
    render(<AssessmentRunner />);
    fireEvent.click(screen.getByRole("button", { name: "All questions" }));
    fireEvent.click(cell(10));
    expect(statement(9)).toBeInTheDocument();
    // The leaving statement's row can linger, frozen, while it slides out
    // (jsdom never finishes the slide); the live toggle is the last one.
    const toggles = screen.getAllByRole("button", { name: "All questions" });
    expect(toggles.at(-1)).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps the Filipino answer shortcuts (O / H) working", () => {
    useAssessmentStore.getState().setLanguage("fil");
    render(<AssessmentRunner />);
    wait(RAPID_ANSWER_THRESHOLD_MS + 10);
    fireEvent.keyDown(document, { key: "h" });
    expect(useAssessmentStore.getState().answers[QUESTIONS[0]!.id]?.value).toBe(
      0,
    );
  });

  it("lets a revisited statement move forward by re-tapping or Next", () => {
    answerFirst(3);
    render(<AssessmentRunner />);
    expect(statement(3)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Previous/ }));
    expect(statement(2)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Next/ })).toBeInTheDocument();

    // Re-tapping the answer already given advances.
    wait(INPUT_GUARD_MS + 10);
    fireEvent.click(radio(2, /Yes/));
    wait(ADVANCE_DELAY_MS + 10);
    expect(statement(3)).toBeInTheDocument();

    // Next works too.
    fireEvent.click(screen.getByRole("button", { name: /Previous/ }));
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(statement(3)).toBeInTheDocument();
  });

  it("opens the finish pop-up when every statement is already answered", () => {
    answerFirst(QUESTIONS.length);
    render(<AssessmentRunner />);
    expect(screen.getByRole("dialog", { name: "All done!" })).toBeInTheDocument();
    // The pop-up is the only way forward: no Finish button behind it.
    expect(
      screen.queryByRole("button", { name: "Finish assessment" }),
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Review my answers/ }));
    wait(500);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(statement(QUESTIONS.length - 1)).toBeInTheDocument();

    // Reviewing brings the button in, and it goes straight to Results.
    fireEvent.click(screen.getByRole("button", { name: "Finish assessment" }));
    expect(push).toHaveBeenCalledExactlyOnceWith("/results");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("ignores taps that land right after a statement appears", () => {
    render(<AssessmentRunner />);
    fireEvent.click(radio(0, /Yes/));
    expect(useAssessmentStore.getState().answers[QUESTIONS[0]!.id]).toBeUndefined();

    // Clear of both the input guard and the rapid-answer threshold.
    wait(RAPID_ANSWER_THRESHOLD_MS + 10);
    fireEvent.click(radio(0, /Yes/));
    expect(useAssessmentStore.getState().answers[QUESTIONS[0]!.id]?.value).toBe(1);
  });

  it("answers with the Y and N keys", () => {
    render(<AssessmentRunner />);
    wait(RAPID_ANSWER_THRESHOLD_MS + 10);
    fireEvent.keyDown(document, { key: "n" });
    expect(useAssessmentStore.getState().answers[QUESTIONS[0]!.id]?.value).toBe(0);
    wait(ADVANCE_DELAY_MS + 10);
    expect(statement(1)).toBeInTheDocument();
  });

  it("clears the answer and blocks advancing on every rapid-answer warning", () => {
    render(<AssessmentRunner />);

    // Strike 1 on Q0: warn only, but still clears the rushed answer and
    // holds the student here instead of letting it carry to Q1.
    wait(INPUT_GUARD_MS + 10);
    fireEvent.keyDown(document, { key: "y" });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(useAssessmentStore.getState().answers[QUESTIONS[0]!.id]).toBeUndefined();
    wait(ADVANCE_DELAY_MS + 10);
    expect(statement(0)).toBeInTheDocument();

    // The rapid-answer guard only measures once per statement view, so this
    // deliberate re-answer is recorded as a normal, non-rapid answer.
    fireEvent.keyDown(document, { key: "y" });
    wait(ADVANCE_DELAY_MS + 10);
    expect(statement(1)).toBeInTheDocument();

    // Strike 2 on Q1: same treatment as strike 1.
    wait(INPUT_GUARD_MS + 10);
    fireEvent.keyDown(document, { key: "y" });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(useAssessmentStore.getState().answers[QUESTIONS[1]!.id]).toBeUndefined();
    wait(ADVANCE_DELAY_MS + 10);
    expect(statement(1)).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "y" });
    wait(ADVANCE_DELAY_MS + 10);
    expect(statement(2)).toBeInTheDocument();

    // Strike 3 on Q2: the final warning blocks and clears exactly the same.
    wait(INPUT_GUARD_MS + 10);
    fireEvent.keyDown(document, { key: "y" });
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    wait(ADVANCE_DELAY_MS * 4);
    // The open modal hides the page from the accessibility tree, so query by
    // text. No advance happens: still the statement that triggered the block.
    expect(screen.getByText(QUESTIONS[2]!.text)).toBeInTheDocument();
    expect(useAssessmentStore.getState().answers[QUESTIONS[2]!.id]).toBeUndefined();
    expect(useAssessmentStore.getState().currentStep).toBe(2);
  });

  it("requires re-answering the cleared statement after the final warning is acknowledged", () => {
    render(<AssessmentRunner />);

    // Reach Q2 via two warn-clear-reanswer cycles (strikes 1 and 2).
    for (let i = 0; i < 2; i++) {
      wait(INPUT_GUARD_MS + 10);
      fireEvent.keyDown(document, { key: "y" });
      wait(ADVANCE_DELAY_MS + 10);
      fireEvent.keyDown(document, { key: "y" });
      wait(ADVANCE_DELAY_MS + 10);
    }
    expect(statement(2)).toBeInTheDocument();

    wait(INPUT_GUARD_MS + 10);
    fireEvent.keyDown(document, { key: "y" }); // strike 3: block

    fireEvent.click(screen.getByRole("button", { name: /Answer Carefully/ }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(statement(2)).toBeInTheDocument();
    expect(useAssessmentStore.getState().answers[QUESTIONS[2]!.id]).toBeUndefined();

    // Answering well clear of the rapid-answer threshold this time.
    wait(RAPID_ANSWER_THRESHOLD_MS + 10);
    fireEvent.keyDown(document, { key: "y" });
    expect(useAssessmentStore.getState().answers[QUESTIONS[2]!.id]?.value).toBe(1);
    wait(ADVANCE_DELAY_MS + 10);
    expect(statement(3)).toBeInTheDocument();
  });

  it("sounds the answer that was chosen, and stays silent when guarded", () => {
    render(<AssessmentRunner />);

    // Inside the input guard nothing is recorded, so nothing should sound.
    fireEvent.click(radio(0, /Yes/));
    expect(playSound).not.toHaveBeenCalled();

    wait(INPUT_GUARD_MS + 10);
    fireEvent.click(radio(0, /Yes/));
    expect(playSound).toHaveBeenCalledExactlyOnceWith("yes");

    playSound.mockClear();
    wait(ADVANCE_DELAY_MS + 10);
    wait(INPUT_GUARD_MS + 10);
    fireEvent.keyDown(document, { key: "n" });
    expect(playSound).toHaveBeenCalledExactlyOnceWith("no");
  });

  it("opens the finish pop-up by itself on the last answer and celebrates once", () => {
    answerFirst(QUESTIONS.length - 1);
    render(<AssessmentRunner />);

    wait(RAPID_ANSWER_THRESHOLD_MS + 10);
    fireEvent.keyDown(document, { key: "y" });
    expect(playSound).toHaveBeenCalledWith("yes");

    // Not before the advance delay: the last tap registers first. The Finish
    // button must not flash in during that gap either.
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Finish assessment" }),
    ).toBeNull();
    expect(playSound).not.toHaveBeenCalledWith("celebration");

    // Then it opens with no click on any finish button.
    wait(ADVANCE_DELAY_MS + 10);
    expect(screen.getByRole("dialog", { name: "All done!" })).toBeInTheDocument();
    expect(playSound.mock.calls.filter(([n]) => n === "celebration")).toHaveLength(1);

    // Review then finish: straight to Results, no second celebration.
    playSound.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /Review my answers/ }));
    wait(500);
    fireEvent.click(screen.getByRole("button", { name: "Finish assessment" }));
    expect(push).toHaveBeenCalledExactlyOnceWith("/results");
    expect(playSound).not.toHaveBeenCalledWith("celebration");
  });

  it("stays silent when a finished quiz is merely reopened", () => {
    answerFirst(QUESTIONS.length);
    render(<AssessmentRunner />);

    expect(screen.getByRole("dialog", { name: "All done!" })).toBeInTheDocument();
    expect(playSound).not.toHaveBeenCalled();
  });

  it("warns instead of celebrating when every answer is No", () => {
    const { setAnswer } = useAssessmentStore.getState();
    QUESTIONS.slice(0, -1).forEach((question) =>
      setAnswer(question.id, { trait: question.trait, value: 0 }),
    );
    render(<AssessmentRunner />);

    wait(RAPID_ANSWER_THRESHOLD_MS + 10);
    fireEvent.keyDown(document, { key: "n" });
    wait(ADVANCE_DELAY_MS + 10);

    expect(
      screen.getByRole("dialog", { name: "Your results may not be accurate" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "All done!" })).toBeNull();
    expect(screen.getByRole("button", { name: "See my results" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Review my answers/ })).toBeInTheDocument();
    expect(playSound).not.toHaveBeenCalledWith("celebration");
  });

  it("shows All done! once any answer is Yes", () => {
    const { setAnswer } = useAssessmentStore.getState();
    QUESTIONS.forEach((question, i) =>
      setAnswer(question.id, { trait: question.trait, value: i === 0 ? 1 : 0 }),
    );
    render(<AssessmentRunner />);

    expect(screen.getByRole("dialog", { name: "All done!" })).toBeInTheDocument();
  });
});

describe("AssessmentRunner question navigator", () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "performance", "queueMicrotask"],
    });
    useAssessmentStore.getState().reset();
    playSound.mockClear();
    push.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Every statement answered except the given 0-based indexes.
  function answerAllExcept(...open: number[]) {
    const { setAnswer } = useAssessmentStore.getState();
    QUESTIONS.forEach((question, i) => {
      if (!open.includes(i)) {
        setAnswer(question.id, { trait: question.trait, value: 1 });
      }
    });
  }

  it("lists every statement and jumps straight to the one chosen", () => {
    render(<AssessmentRunner />);
    const nav = screen.getByRole("navigation", { name: "Question navigator" });
    expect(nav.querySelectorAll("button")).toHaveLength(QUESTIONS.length);
    expect(cell(1)).toHaveAttribute("aria-current", "step");

    fireEvent.click(cell(10));
    expect(statement(9)).toBeInTheDocument();
    expect(cell(10)).toHaveAttribute("aria-current", "step");
    expect(cell(1)).not.toHaveAttribute("aria-current");
    expect(screen.getByText(`Question 10 of ${QUESTIONS.length}`)).toBeInTheDocument();
  });

  it("keeps every answer while jumping between statements", () => {
    answerFirst(3);
    render(<AssessmentRunner />);
    expect(statement(3)).toBeInTheDocument();

    fireEvent.click(cell(2));
    expect(statement(1)).toBeInTheDocument();
    expect(radio(1, /Yes/)).toHaveAttribute("aria-checked", "true");

    fireEvent.click(cell(30));
    expect(statement(29)).toBeInTheDocument();
    fireEvent.click(cell(1));
    expect(radio(0, /Yes/)).toHaveAttribute("aria-checked", "true");

    expect(Object.keys(useAssessmentStore.getState().answers)).toHaveLength(3);
    for (const n of [1, 2, 3]) {
      expect(cell(n)).toHaveAccessibleName(`Question ${n}, answered`);
    }
  });

  it("marks a statement answered the moment its answer is chosen", () => {
    render(<AssessmentRunner />);
    expect(cell(1)).toHaveAccessibleName("Question 1, not answered");
    expect(cell(1)).toHaveAttribute("data-state", "open");

    wait(RAPID_ANSWER_THRESHOLD_MS + 10);
    fireEvent.keyDown(document, { key: "y" });
    expect(cell(1)).toHaveAccessibleName("Question 1, answered");
    expect(cell(1)).toHaveAttribute("data-state", "answered");
    // Still current until the advance lands.
    expect(cell(1)).toHaveAttribute("aria-current", "step");
    expect(cell(2)).toHaveAccessibleName("Question 2, not answered");

    wait(ADVANCE_DELAY_MS + 10);
    expect(cell(2)).toHaveAttribute("aria-current", "step");
    expect(cell(1)).toHaveAttribute("data-state", "answered");
  });

  it("hides Finish until every statement is answered", () => {
    answerAllExcept(4, 11);
    render(<AssessmentRunner />);
    expect(
      screen.queryByRole("button", { name: "Finish assessment" }),
    ).toBeNull();
  });

  it("skips a statement without answering it, and comes back to it", () => {
    render(<AssessmentRunner />);
    fireEvent.click(screen.getByRole("button", { name: /Skip for now/ }));
    expect(statement(1)).toBeInTheDocument();
    expect(useAssessmentStore.getState().answers[QUESTIONS[0]!.id]).toBeUndefined();
    expect(cell(1)).toHaveAccessibleName("Question 1, not answered");

    // Skipping past the end wraps to the earliest open statement.
    answerAllExcept(0, QUESTIONS.length - 1);
    fireEvent.click(cell(QUESTIONS.length));
    fireEvent.click(screen.getByRole("button", { name: /Skip for now/ }));
    expect(statement(0)).toBeInTheDocument();
  });

  it("holds Skip on screen while the answer advances", () => {
    render(<AssessmentRunner />);
    const skip = () => screen.queryByRole("button", { name: /Skip for now/ });
    expect(skip()).toBeInTheDocument();

    wait(RAPID_ANSWER_THRESHOLD_MS + 10);
    fireEvent.keyDown(document, { key: "y" });
    // Mid-advance the corner keeps Skip rather than blanking or flashing Next.
    wait(ADVANCE_DELAY_MS - 10);
    expect(skip()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Next/ })).toBeNull();

    wait(20);
    expect(statement(1)).toBeInTheDocument();
    expect(skip()).toBeInTheDocument();
  });

  it("offers no Skip on the last open statement", () => {
    answerAllExcept(4);
    render(<AssessmentRunner />);
    expect(statement(4)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Skip for now/ })).toBeNull();
  });

  it("finishes only once every gap is answered, and submits once", () => {
    answerAllExcept(4, 11);
    render(<AssessmentRunner />);
    expect(statement(4)).toBeInTheDocument();

    // A fresh answer skips the statements that already have one.
    wait(RAPID_ANSWER_THRESHOLD_MS + 10);
    fireEvent.keyDown(document, { key: "y" });
    wait(ADVANCE_DELAY_MS + 10);
    expect(statement(11)).toBeInTheDocument();

    wait(RAPID_ANSWER_THRESHOLD_MS + 10);
    fireEvent.keyDown(document, { key: "n" });
    wait(ADVANCE_DELAY_MS + 10);
    // Answering the last gap opens the finish pop-up on its own.
    expect(screen.getByRole("dialog", { name: "All done!" })).toBeInTheDocument();

    const results = screen.getByRole("button", { name: "See my results" });
    fireEvent.click(results);
    fireEvent.click(results);
    expect(push).toHaveBeenCalledExactlyOnceWith("/results");
    expect(results).toBeDisabled();
  });

  it("disables the navigator while the rapid-answer pause is open", () => {
    render(<AssessmentRunner />);
    for (let i = 0; i < 2; i++) {
      wait(INPUT_GUARD_MS + 10);
      fireEvent.keyDown(document, { key: "y" });
      wait(ADVANCE_DELAY_MS + 10);
      fireEvent.keyDown(document, { key: "y" });
      wait(ADVANCE_DELAY_MS + 10);
    }
    wait(INPUT_GUARD_MS + 10);
    fireEvent.keyDown(document, { key: "y" }); // strike 3: block
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    // The modal hides the page from the accessibility tree.
    const nav = screen.getByRole("navigation", {
      name: "Question navigator",
      hidden: true,
    });
    for (const button of nav.querySelectorAll("button")) {
      expect(button).toBeDisabled();
    }
  });
});
