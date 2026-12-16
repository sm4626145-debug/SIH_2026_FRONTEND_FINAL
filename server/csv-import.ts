import { parse } from "csv-parse/sync";
import { ApiError } from "./errors";

export function parseCsvRows(
  body: unknown,
  expectedHeaders: readonly string[],
  maxRows = 5000,
): string[][] {
  if (typeof body !== "string" || body.length === 0) {
    throw new ApiError(400, "CSV_REQUIRED", "Choose a non-empty CSV file.");
  }

  let rows: string[][];
  try {
    rows = parse(body, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      max_record_size: 4096,
    }) as string[][];
  } catch {
    throw new ApiError(400, "INVALID_CSV", "The CSV could not be parsed. Check its quoting and rows.");
  }

  const header = rows[0];
  if (!header || header.length !== expectedHeaders.length || header.some((value, index) => value !== expectedHeaders[index])) {
    throw new ApiError(
      400,
      "INVALID_CSV_HEADERS",
      `CSV headers must be exactly: ${expectedHeaders.join(",")}.`,
    );
  }
  const dataRows = rows.slice(1);
  if (dataRows.length === 0) {
    throw new ApiError(400, "CSV_ROWS_REQUIRED", "Add at least one data row below the header.");
  }
  if (dataRows.length > maxRows) {
    throw new ApiError(400, "CSV_TOO_MANY_ROWS", `A CSV may contain at most ${maxRows} data rows.`);
  }
  if (dataRows.some((row) => row.length !== expectedHeaders.length)) {
    throw new ApiError(400, "INVALID_CSV_COLUMNS", "Every CSV row must have the same columns as the header.");
  }
  return dataRows;
}

export function toCsvRowObject(
  row: string[],
  headers: readonly string[],
): Record<string, string> {
  return Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""]));
}
