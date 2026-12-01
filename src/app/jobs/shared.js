// Shared by the public careers pages (/jobs/...) and the ERP's Recruitment page.
import moment from "moment";

export const TYPE_LABEL = { "full-time": "Full-time", "part-time": "Part-time", contract: "Contract", internship: "Internship", temporary: "Temporary" };
export const WORKPLACE_LABEL = { "on-site": "On-site", hybrid: "Hybrid", remote: "Remote" };
export const fmtDate = (d) => (d ? moment(d).format("D MMM YYYY") : "");

/** A picked file as { name, data: "data:…;base64,…" }. */
export const readFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve({ name: file.name, data: reader.result });
  reader.onerror = () => reject(new Error("The file couldn't be read"));
  reader.readAsDataURL(file);
});
