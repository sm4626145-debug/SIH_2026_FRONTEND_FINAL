import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "./errors";
import { parseCsvRows, toCsvRowObject } from "./csv-import";

const headers = ["course_code", "term", "enrolled_count", "report_date", "source_name"];

test("parses template headers, BOMs, CRLF, and quoted commas", () => {
  const csv = `\uFEFF${headers.join(",")}\r\nCS301,2026-Fall,42,2026-12-01,"University, Registrar"`;
  const rows = parseCsvRows(csv, headers);
  assert.deepEqual(toCsvRowObject(rows[0]!, headers), {
    course_code: "CS301",
    term: "2026-Fall",
    enrolled_count: "42",
    report_date: "2026-12-01",
    source_name: "University, Registrar",
  });
});

test("rejects CSV headers that do not match the template", () => {
  assert.throws(
    () => parseCsvRows("term,course_code\n2026-Fall,CS301", headers),
    (error: unknown) =>
      error instanceof ApiError && error.code === "INVALID_CSV_HEADERS",
  );
});

test("rejects template files without data rows", () => {
  assert.throws(
    () => parseCsvRows(headers.join(","), headers),
    (error: unknown) =>
      error instanceof ApiError && error.code === "CSV_ROWS_REQUIRED",
  );
});
