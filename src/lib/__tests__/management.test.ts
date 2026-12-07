import { describe, it, expect } from "vitest";
import {
  managementRange,
  recurrence,
  addDays,
  managementDate,
} from "../management";
describe("management periods and retention", () => {
  it("does not classify a new tutor or zero interval as late", () => {
    expect(recurrence(null, null)).toBeNull();
    expect(recurrence("2026-11-01", null)).toBeNull();
    expect(recurrence("2026-11-01", 0)).toBeNull();
  });
  it("distinguishes habitual return and an estimate over 1.5 intervals", () => {
    expect(recurrence("2026-11-01", 15, "2026-11-16")).toEqual({
      elapsed: 15,
      expected: "2026-11-16",
      late: false,
    });
    expect(recurrence("2026-11-01", 15, "2026-11-26")?.late).toBe(true);
  });
  it("handles leap days and year changes", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(managementRange("previous", "", "", "2027-01-05")).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });
  it("bounds current week and month at today", () => {
    expect(managementRange("week", "", "", "2026-12-07")).toEqual({
      from: "2026-12-06",
      to: "2026-12-07",
    });
    expect(managementRange("month", "", "", "2026-12-07")).toEqual({
      from: "2026-12-01",
      to: "2026-12-07",
    });
  });
  it("rejects invalid/reversed custom dates", () => {
    expect(() =>
      managementRange("custom", "2026-02-30", "2026-03-01"),
    ).toThrow();
    expect(() =>
      managementRange("custom", "2026-12-10", "2026-12-01"),
    ).toThrow();
    expect(() => managementRange("custom", "", "")).toThrow();
  });
  it("formats date-only values without timezone conversion", () =>
    expect(managementDate("2026-12-07")).toBe("07/12/2026"));
  it('formats timestamps in the São Paulo calendar day',()=>expect(managementDate('2026-12-07T01:00:00Z')).toBe('06/12/2026'));
});
