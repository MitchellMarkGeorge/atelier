import { describe, expect, it } from "vitest";
import { describeReview, type Reviewer } from "./review.ts";

const jonas = (verdict: Reviewer["verdict"], rest: Partial<Reviewer> = {}): Reviewer => ({
  name: "Jonas Weber",
  verdict,
  ...rest,
});
const dev = (verdict: Reviewer["verdict"]): Reviewer => ({ name: "Dev Patel", verdict });

describe("describeReview", () => {
  it("says nothing when nobody was asked", () => {
    expect(describeReview([])).toBeUndefined();
  });

  it("names who was asked", () => {
    expect(describeReview([jonas("asked")])?.words).toBe("Asked Jonas");
    expect(describeReview([jonas("asked"), dev("asked")])?.words).toBe("Asked Jonas and Dev");
  });

  it("counts what is open", () => {
    expect(describeReview([jonas("changes", { open: 4 })])).toEqual({
      dot: "waiting",
      words: "Jonas wants changes",
      more: "4 open",
    });
    expect(describeReview([jonas("commented", { open: 1 })])).toMatchObject({
      dot: "idle",
      words: "Jonas commented",
      more: "1 open",
    });
  });

  it("puts the worst news first, and the next after it", () => {
    expect(describeReview([dev("approved"), jonas("changes")])).toMatchObject({
      words: "Jonas wants changes",
      more: "Dev approved",
    });
    expect(describeReview([dev("approved"), jonas("asked")])).toMatchObject({
      words: "Asked Jonas",
      more: "Dev approved",
    });
  });

  it("says what is being fixed, and then that it was", () => {
    const wants = jonas("changes", { open: 1 });
    expect(describeReview([wants], { fixing: 3 })).toEqual({
      dot: "working",
      words: "3 being fixed",
      more: "1 open",
    });
    expect(describeReview([jonas("changes")], { fixed: 3 })).toEqual({
      dot: "done",
      words: "3 fixed",
      more: "Jonas has been told",
    });
    // something is still open, so it is not done
    expect(describeReview([wants], { fixed: 3 })?.words).toBe("Jonas wants changes");
  });

  it("does not count an approval of code that has changed", () => {
    expect(describeReview([jonas("out-of-date", { since: 1 }), dev("approved")])).toEqual({
      dot: "waiting",
      words: "Approval out of date",
      more: "1 file since",
    });
  });

  it("does not let someone who was not asked lead", () => {
    const maya: Reviewer = { name: "Maya Lindqvist", verdict: "commented", unasked: true };
    expect(describeReview([jonas("approved"), maya])?.words).toBe("Jonas approved");
    expect(describeReview([maya])?.words).toBe("Maya commented");
  });

  it("says who approved", () => {
    expect(describeReview([jonas("approved"), dev("approved")])).toEqual({
      dot: "done",
      words: "Jonas and Dev approved",
    });
  });
});
