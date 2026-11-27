"use strict";

const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const readline = require("node:readline");
const { pathToFileURL } = require("node:url");

async function main() {
  const browser = process.argv[2] || path.join(
    process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)",
    "Microsoft", "Edge", "Application", "msedge.exe"
  );
  const root = path.resolve(__dirname, "..");
  const tempRoot = fs.realpathSync(os.tmpdir());
  const temp = fs.mkdtempSync(path.join(tempRoot, "g215-tests-"));

  try {
    for (const filename of ["styles.css", "offline-data.js", "app.js"]) {
      fs.copyFileSync(path.join(root, filename), path.join(temp, filename));
    }
    const page = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "demo.txt"), "utf8");
    const cases = fs.readFileSync(path.join(__dirname, "browser-cases.js"), "utf8");
    fs.writeFileSync(path.join(temp, "index.html"), page.replace("</head>", '<script defer src="browser-cases.js"></script>\n</head>'));
    fs.writeFileSync(path.join(temp, "browser-cases.js"), `globalThis.g215Fixture = ${JSON.stringify(fixture)};\n${cases}`);

    const child = spawn(browser, [
      "--headless", "--disable-gpu", "--no-first-run", "--disable-background-networking", "--disable-extensions",
      // Tắt cả tiện ích thành phần có trang chạy nền để giảm log ngoài bài kiểm thử.
      "--disable-component-extensions-with-background-pages",
      "--proxy-server=http://127.0.0.1:9",
      "--enable-logging=stderr", "--enable-precise-memory-info",
      `--user-data-dir=${path.join(temp, "profile")}`,
      pathToFileURL(path.join(temp, "index.html")).href
    ], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    const closed = new Promise(resolve => child.once("close", resolve));
    const lines = readline.createInterface({ input: child.stderr });
    const browserConsole = [];
    let readingConsole = false;
    let timer;
    try {
      const result = await new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error("Timed out waiting for Edge checks.")), 45000);
        child.once("error", reject);
        child.once("exit", code => reject(new Error(`Edge exited before the checks finished (${code}).`)));
        lines.on("line", line => {
          if (/^\[\d+:\d+:/.test(line)) {
            readingConsole = /:CONSOLE:\d+\]/.test(line);
          }
          if (readingConsole) {
            browserConsole.push(line);
          }
          if (/:CONSOLE:\d+\] "Uncaught\b/.test(line)) {
            reject(new Error("Uncaught JavaScript error in Edge."));
            return;
          }
          const report = line.match(/:CONSOLE:\d+\] "G215_(PASS|FAIL) (\{.*\})", source:/);
          if (!report) {
            return;
          }
          try {
            const payload = JSON.parse(report[2]);
            if (report[1] === "FAIL") {
              reject(new Error(payload.stack || payload.message));
            } else {
              resolve(payload);
            }
          } catch (error) {
            reject(error);
          }
        });
      });
      console.log(JSON.stringify(result, null, 2));
    } catch (error) {
      if (browserConsole.length) {
        console.error(browserConsole.join("\n"));
      }
      throw error;
    } finally {
      clearTimeout(timer);
      lines.close();
      child.kill();
      await closed;
    }
  } finally {
    const resolved = fs.realpathSync(temp);
    if (path.dirname(resolved) === tempRoot && path.basename(resolved).startsWith("g215-tests-")) {
      try {
        fs.rmSync(resolved, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
      } catch (error) {
        console.warn(`Test profile cleanup failed (${error.code}).`);
      }
    }
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
