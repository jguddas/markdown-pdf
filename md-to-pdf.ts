import { execFileSync } from "child_process";
import { mkdtempSync, readFileSync, renameSync, rmSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { mdToHtml } from "./md-to-html";

async function main() {
  const [, , source, destination] = process.argv;
  const html = await mdToHtml(readFileSync(source, "utf8"), { title: "" });
  const tmpDir = mkdtempSync(join(dirname(destination), ".markdown-to-pdf-"));
  try {
    const pdf = join(tmpDir, "output.pdf");
    const report = execFileSync(
      "prince",
      [
        "--pdf-profile=PDF/UA-1",
        "--script",
        fileURLToPath(new URL("./paginate.js", import.meta.url)),
        "-",
        "-o",
        pdf,
      ],
      { input: html, encoding: "utf8" },
    );
    if (!report.includes("Sections fit")) {
      throw new Error(report || "Could not verify section pagination");
    }
    renameSync(pdf, destination);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
