import { execFileSync, spawn } from "child_process";
import { mkdtempSync, readFileSync, renameSync, rmSync, watch } from "fs";
import { basename, dirname, join, parse, resolve } from "path";
import { fileURLToPath } from "url";
import { mdToHtml } from "./md-to-html";

const fontImports = [400, 500, 600, 700, 800]
  .flatMap((weight) => [`sora/${weight}`, `inter/${weight}`, `inter/${weight}-italic`])
  .map((font) => `@import url("${import.meta.resolve(`@fontsource/${font}.css`)}");`)
  .join("\n");

async function render(markdown: string, destination: string) {
  const html = await mdToHtml(markdown, { title: parse(destination).name, fontImports });
  const tmpDir = mkdtempSync(join(dirname(destination), ".markdown-to-pdf-"));
  try {
    const pdf = join(tmpDir, "output.pdf");
    const report = execFileSync(
      "prince",
      ["--pdf-profile=PDF/UA-1", "--script",
        fileURLToPath(new URL("./paginate.js", import.meta.url)), "-", "-o", pdf],
      { input: html, encoding: "utf8" },
    );
    if (!report.includes("Sections fit")) {
      throw new Error(report || "Could not verify section pagination");
    }
    const clean = join(tmpDir, "clean.pdf");
    execFileSync("uv", ["run", "--script",
      fileURLToPath(new URL("./clean-pdf.py", import.meta.url)), pdf, clean]);
    renameSync(clean, destination);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  const args = process.argv.slice(2);
  const preview = args[0] === "--preview";
  const watching = preview || args[0] === "--watch";
  const [source, output] = watching ? args.slice(1) : args;
  if (!source) throw new Error("Usage: md-to-pdf.ts [--watch|--preview] input.md [output.pdf]");
  const destination = output ?? join(dirname(source), `${parse(source).name}.pdf`);
  if (resolve(source) === resolve(destination)) throw new Error("Choose a different output path");
  if (!watching) return render(readFileSync(source, "utf8"), destination);

  const viewer = preview ? spawn("swift", [
    fileURLToPath(new URL("./preview.swift", import.meta.url)), resolve(destination),
  ], { stdio: ["pipe", "inherit", "inherit"] }) : undefined;
  viewer?.stdin.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code !== "EPIPE") throw error;
  });
  viewer?.on("exit", (code) => process.exit(code ?? 0));

  let previous: string | undefined;
  let running = false;
  let pending = false;
  async function rebuild() {
    if (running) {
      pending = true;
      return;
    }
    running = true;
    try {
      const markdown = readFileSync(source, "utf8");
      if (markdown === previous) return;
      const start = performance.now();
      await render(markdown, destination);
      previous = markdown;
      viewer?.stdin.write("reload\n");
      console.log(`${destination} (${Math.round(performance.now() - start)} ms)`);
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
    } finally {
      running = false;
      if (pending) {
        pending = false;
        void rebuild();
      }
    }
  }

  let timer: NodeJS.Timeout;
  watch(dirname(source), (_, filename) => {
    if (filename && filename !== basename(source)) return;
    clearTimeout(timer);
    timer = setTimeout(rebuild, 40);
  });
  await rebuild();
}

await main();
