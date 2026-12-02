import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// The repository is public and everything in public/ is also deployed to the site,
// so personal documents (CVs, certificates, official letters) must never be committed.
// Removing them later requires rewriting Git history.
export const BLOCKED_DOCUMENT_EXTENSIONS = new Set([
  ".doc",
  ".docx",
  ".odt",
  ".pages",
  ".pdf",
  ".rtf",
]);

// Deliberate, reviewed exceptions only (exact repository paths).
export const ALLOWED_DOCUMENTS = new Set([]);

export function findBlockedDocuments(filePaths, allowlist = ALLOWED_DOCUMENTS) {
  return filePaths
    .map((filePath) => filePath.replaceAll("\\", "/"))
    .filter((filePath) => BLOCKED_DOCUMENT_EXTENSIONS.has(path.extname(filePath).toLowerCase()))
    .filter((filePath) => !allowlist.has(filePath));
}

function getGitVisibleFiles() {
  return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: rootDirectory,
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean);
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  const blocked = findBlockedDocuments(getGitVisibleFiles());
  if (blocked.length) {
    for (const filePath of blocked) {
      console.error(
        `Document check: ${filePath} must not be committed (the repository is public). ` +
          "Remove it, or add a reviewed exception to ALLOWED_DOCUMENTS in scripts/check-documents.mjs.",
      );
    }
    process.exitCode = 1;
  } else {
    console.log("Document check passed: no PDF or office documents in Git-visible files.");
  }
}
