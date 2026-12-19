// Names Excel accepts. A sheet name has at most 31 characters and none of \ / ? * [ ] :
// (longer or other names make the export fail).

/** A safe sheet name from any text (a bank, customer or report name). */
export const sheetName = (text) =>
  String(text ?? "").replace(/[\\/?*[\]:]/g, "-").slice(0, 31).replace(/^[\s']+|[\s']+$/g, "") || "Sheet1";

/** A safe file name, without the extension. */
export const fileName = (text) =>
  String(text ?? "").replace(/[\\/?*:"<>|]/g, "-").slice(0, 120).trim() || "report";
