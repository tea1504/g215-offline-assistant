"use strict";

// This script runs only in a temporary copy of the page created by run-edge.cjs.
(async () => {
  const cases = [];
  const metrics = {};
  const MiB = 1024 ** 2;
  const KiB = 1024;
  const el = id => document.getElementById(id);
  const state = () => el("dataset-status").textContent;
  const assert = (condition, message) => {
    if (!condition) {
      throw new Error(message);
    }
  };

  async function waitFor(condition, message) {
    for (let step = 0; step < 2000; step += 1) {
      if (condition()) {
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 5));
    }
    throw new Error(message);
  }

  function setFiles(inputId, files) {
    const input = el(inputId);
    const transfer = new DataTransfer();
    for (const file of files) {
      transfer.items.add(file);
    }
    input.files = transfer.files;
  }

  function choose(...files) {
    setFiles("files", files);
    el("files").dispatchEvent(new Event("change"));
  }

  function lookup(line) {
    el("lookup-line").value = line;
    el("lookup").requestSubmit();
  }

  async function showLine(line, expected, location) {
    lookup(line);
    await waitFor(() => !el("evidence").hidden, "Evidence did not open");
    assert(el("evidence-text").textContent === expected, "Unexpected evidence text");
    assert(el("evidence-location").textContent.endsWith(location), "Unexpected byte range");
  }

  const utf8 = new TextEncoder();
  const fixture = globalThis.g215Fixture;
  const demo = new File([fixture], "demo.txt");
  const short = new File(["mới\n"], "demo.txt");
  const invalid = new File([new Uint8Array([0x41, 0xc3])], "invalid.txt");

  function syntheticFile(name, size, lines, first = "") {
    const remainingLines = lines - Number(first.length > 0);
    const width = Math.floor((size - first.length) / remainingLines);
    const wideCount = (size - first.length) % remainingLines;
    const wideRecord = "x".repeat(width - 1) + "\r\n";
    const narrowRecord = "y".repeat(width - 2) + "\r\n";
    return {
      file: new File([first, wideRecord.repeat(wideCount), narrowRecord.repeat(remainingLines - wideCount)], name),
      wideRecord,
      narrowRecord
    };
  }

  function childFile(folder, text, name = "demo.txt") {
    const file = new File([text], name);
    Object.defineProperty(file, "webkitRelativePath", { value: `${folder}/${name}` });
    return file;
  }

  function holdSlice(filename, size) {
    const original = File.prototype.slice;
    let release;
    let started = false;
    const gate = new Promise(resolve => { release = resolve; });
    File.prototype.slice = function (start, end) {
      const part = original.call(this, start, end);
      if (this.name === filename && part.size === size) {
        part.arrayBuffer = async () => {
          started = true;
          await gate;
          return Blob.prototype.arrayBuffer.call(part);
        };
      }
      return part;
    };
    return {
      started: () => started,
      release: () => {
        File.prototype.slice = original;
        release();
      }
    };
  }

  try {
    if (window.name.startsWith("g215-results=")) {
      const before = JSON.parse(window.name.slice("g215-results=".length));
      window.name = "";
      assert(state() === "Chưa có bộ dữ liệu." && el("lookup-fields").disabled, "Reload restored a dataset");
      assert(el("evidence-text").textContent === "" && !el("files").files.length && !el("directory").files.length,
        "Reload retained evidence or files");
      assert(performance.getEntriesByType("resource").every(entry => entry.name.startsWith("file:")), "Nonlocal page resource");
      before.cases.push("Reload starts an empty session; resource URLs are local");
      console.log("G215_PASS " + JSON.stringify(before));
      return;
    }

    assert(getComputedStyle(document.body).marginTop === "0px", "Local CSS did not load");
    assert(el("lookup-fields").disabled, "Lookup is available before import");
    const limitsText = el("limits").textContent;
    assert(["128 tệp", "32 MiB mỗi tệp", "96 MiB", "1.000.000 dòng", "64 KiB"].every(value => limitsText.includes(value)),
      "Import limits are missing or incorrect in the UI");
    choose(demo, short, new File([], "empty.txt"));
    await waitFor(() => state().includes("7 dòng"), "Fixture import did not finish");
    assert(Array.from(el("lookup-file").options, option => option.text).join("|") ===
      "#1 demo.txt|#2 demo.txt|#3 empty.txt", "Duplicate labels were lost");
    assert(el("lookup-file").options[2].disabled, "Empty file is selectable");
    await showLine(4, "  SET DEMO_COL_A = 2 WHERE DEMO_ID = 9\n", "[153, 192)");
    await showLine(5, fixture.split("\n")[4] + "\n", "[192, 261)");
    await showLine(6, fixture.split("\n")[5] + "\n", "[261, 326)");
    assert(el("evidence-text").childElementCount === 0, "Log HTML became DOM");
    el("lookup-file").value = "2";
    el("lookup-file").dispatchEvent(new Event("change"));
    await showLine(1, "mới\n", "[0, 6)");
    cases.push("Fixture offsets, duplicate names, empty file and HTML as text");

    const activeState = state();
    async function expectRejected(files, errorText) {
      choose(...files);
      await waitFor(() => el("import-status").textContent.includes(errorText), `Missing rejection: ${errorText}`);
      assert(state() === activeState && el("lookup-file").value === "2" && !el("evidence").hidden &&
        el("evidence-text").textContent === "mới\n", `Rejection changed active data: ${errorText}`);
    }
    await expectRejected([invalid], "không hợp lệ");
    await expectRejected([new File(["x".repeat(64 * KiB) + "\n"], "wide.txt")], "64 KiB");
    const halfLines = "\n".repeat(500_000);
    await expectRejected([new File([halfLines], "many-a.txt"), new File([halfLines, "\n"], "many-b.txt")], "1.000.000 dòng");
    await expectRejected(Array.from({ length: 129 }, (_, i) => new File([], `${i}.txt`)), "1 đến 128");
    const oversize = new Blob([new ArrayBuffer(32 * MiB + 1)]);
    await expectRejected([new File([oversize], "oversize.txt")], "32 MiB mỗi tệp");
    const fullSize = oversize.slice(0, 32 * MiB);
    await expectRejected([new File([fullSize], "a.txt"), new File([fullSize], "b.txt"),
      new File([fullSize], "c.txt"), new File(["x"], "extra.txt")], "96 MiB");
    cases.push("UTF-8 failures and all five input limits preserve the dataset");

    // First four lines occupy 65,535 bytes, splitting the following UTF-8 character across chunks.
    const prefix = "a".repeat(16382) + "\n" + ("b".repeat(16383) + "\n").repeat(3);
    const last = "語\r\n\ufeff日本";
    assert(utf8.encode(prefix).length === 65535, "Incorrect UTF-8 boundary fixture");
    choose(new File([prefix, last], "boundary.txt"));
    await waitFor(() => state().includes("Phiên bản 2"), "Chunk boundary import failed");
    await showLine(5, "語\r\n", "[65535, 65540)");
    await showLine(6, "\ufeff日本", "[65540, 65549)");
    const crlfPrefix = ("c".repeat(16383) + "\n").repeat(3) + "e\n" + "d".repeat(16381);
    const crlf = new File([crlfPrefix, "\r\nfinal"], "crlf.txt");
    choose(crlf, new File(["\ufeffđầu\r\ncuối"], "bom.txt"));
    await waitFor(() => state().includes("Phiên bản 3"), "CRLF/BOM fixture import failed");
    await showLine(6, "final", "[65537, 65542)");
    el("lookup-file").value = "2";
    el("lookup-file").dispatchEvent(new Event("change"));
    await showLine(1, "đầu\r\n", "[0, 11)");
    cases.push("BOM, LF/CRLF, split UTF-8 and final line without a newline");

    const longRecord = "x".repeat(64 * KiB - 2) + "\r\n";
    const { file: largeA, wideRecord, narrowRecord } = syntheticFile("large-a.txt", 32 * MiB, 540_000, longRecord);
    const { file: largeB } = syntheticFile("large-b.txt", 32 * MiB, 230_000);
    const otherFiles = Array.from({ length: 126 }, (_, i) => syntheticFile(
      `small-${i}.txt`,
      Math.floor(32 * MiB / 126) + Number(i < (32 * MiB) % 126),
      Math.floor(230_000 / 126) + Number(i < 230_000 % 126)
    ).file);
    const load = [largeA, largeB, ...otherFiles];
    assert(load.reduce((bytes, file) => bytes + file.size, 0) === 96 * MiB, "Incorrect heavy fixture size");
    const importStarted = performance.now();
    let frameCount = 0;
    let maxFrameGapMs = 0;
    let lastFrame;
    let maxJsHeap = performance.memory?.usedJSHeapSize ?? null;
    const initialJsHeap = maxJsHeap;

    function measureFrame() {
      if (el("import-progress").hidden) {
        return;
      }
      const now = performance.now();
      if (lastFrame !== undefined) {
        maxFrameGapMs = Math.max(maxFrameGapMs, now - lastFrame);
      }
      if (maxJsHeap !== null) {
        maxJsHeap = Math.max(maxJsHeap, performance.memory.usedJSHeapSize);
      }
      lastFrame = now;
      frameCount += 1;
      requestAnimationFrame(measureFrame);
    }

    choose(...load);
    requestAnimationFrame(measureFrame);
    await waitFor(() => el("progress").value > 0, "Large import had no progress");
    assert(state().includes("Phiên bản 3"), "Import published a partial dataset");
    const inputHandledAt = performance.now();
    await showLine(2, "cuối", "[11, 17)");
    metrics.concurrentLookupMs = Math.round(performance.now() - inputHandledAt);
    assert(state().includes("Phiên bản 3"), "Old dataset unavailable during import");
    await waitFor(() => state().includes("Phiên bản 4"), "96 MiB import timed out");
    metrics.importMs = Math.round(performance.now() - importStarted);
    assert(state().includes("128 tệp · 1000000 dòng") && el("evidence").hidden, "Replacement did not activate atomically");
    assert(el("lookup-line").max === "540000", "Large file line count changed");
    await showLine(1, longRecord, "[0, 65536)");
    const blockBoundary = longRecord.length + 4095 * wideRecord.length;
    await showLine(4097, wideRecord, `[${blockBoundary}, ${blockBoundary + wideRecord.length})`);
    await showLine(540_000, narrowRecord, `[${largeA.size - narrowRecord.length}, ${largeA.size})`);
    assert(frameCount >= 2, "No recurring animation frames during heavy import");
    metrics.framesDuringImport = frameCount;
    metrics.maxFrameGapMs = Math.round(maxFrameGapMs);
    metrics.maxSampledJsHeapIncrease = maxJsHeap === null ? null : maxJsHeap - initialJsHeap;
    cases.push("96 MiB, 128 files and 1,000,000 lines import responsively with exact byte ranges");

    const pendingImport = holdSlice("large-a.txt", 65536);
    choose(largeA);
    await waitFor(pendingImport.started, "Import read was not held");
    const cancelStarted = performance.now();
    el("cancel-import").click();
    metrics.cancelUiMs = Number((performance.now() - cancelStarted).toFixed(2));
    pendingImport.release();
    await new Promise(resolve => setTimeout(resolve, 50));
    assert(state().includes("Phiên bản 4") && el("import-status").textContent.includes("Đã hủy"),
      "Canceled import published data or changed its status");
    cases.push("Cancel during an in-flight import read");

    let pendingLookup = holdSlice("large-a.txt", longRecord.length);
    lookup(1);
    await waitFor(pendingLookup.started, "Lookup read was not held");
    el("cancel-lookup").click();
    pendingLookup.release();
    await new Promise(resolve => setTimeout(resolve, 50));
    assert(el("evidence").hidden && el("lookup-status").textContent.includes("Đã hủy"), "Canceled lookup published evidence");
    pendingLookup = holdSlice("large-a.txt", longRecord.length);
    lookup(1);
    await waitFor(pendingLookup.started, "Old lookup was not held");
    choose(short);
    await waitFor(() => state().includes("Phiên bản 5"), "Replacement failed");
    await showLine(1, "mới\n", "[0, 6)");
    pendingLookup.release();
    await new Promise(resolve => setTimeout(resolve, 50));
    assert(el("evidence-text").textContent === "mới\n", "Stale lookup overwrote the new result");
    cases.push("Canceled and old lookups cannot overwrite current results");

    const relativeName = "Synthetic/<b>/demo.txt";
    const folderFiles = [childFile("Synthetic/Billing", "a\n"), childFile("Synthetic/<b>", "語\r\n"),
      childFile("Synthetic", "extra", "extra.csv")];
    assert(el("directory").webkitdirectory, "Directory picker is not enabled");
    setFiles("directory", folderFiles);
    el("directory").dispatchEvent(new Event("change"));
    await waitFor(() => state().includes("Phiên bản 6 · 3 tệp"), "Directory import did not include all files");
    assert(Array.from(el("lookup-file").options, option => option.textContent).join("|") ===
      `#1 Synthetic/Billing/demo.txt|#2 ${relativeName}|#3 Synthetic/extra.csv`, "Relative path labels were lost");
    const folderItem = el("dataset-files").children[1];
    assert(folderItem.textContent.startsWith(`#2 ${relativeName} · `) && folderItem.childElementCount === 0,
      "Path is missing or rendered as HTML in the dataset list");
    el("lookup-file").value = "2";
    el("lookup-file").dispatchEvent(new Event("change"));
    await showLine(1, "語\r\n", "[0, 5)");
    assert(el("evidence-location").textContent.startsWith(`#2 ${relativeName} · `) &&
      el("evidence-location").childElementCount === 0, "Relative path is missing or rendered as HTML in evidence");
    cases.push("Directory import includes subfolders and all extensions, and renders duplicate labels as text");

    setFiles("files", [demo]);
    setFiles("directory", folderFiles);
    el("clear-session").click();
    assert(state() === "Chưa có bộ dữ liệu." && el("evidence-text").textContent === "", "Clear retained data");
    assert(!el("files").files.length && !el("directory").files.length, "Clear retained file or directory selections");
    cases.push("Clear session removes file and folder selections and visible results");
    choose(demo);
    await waitFor(() => state().includes("Phiên bản 1"), "Could not reimport after clear");
    await showLine(1, fixture.split("\n")[0] + "\n", "[0, 52)");
    assert(performance.getEntriesByType("resource").every(entry => entry.name.startsWith("file:")), "Nonlocal resource during use");
    let connectBlocked = false;
    document.addEventListener("securitypolicyviolation", event => {
      if (event.effectiveDirective === "connect-src") {
        connectBlocked = true;
      }
    }, { once: true });
    await fetch("https://example.invalid/g215-csp-probe").catch(() => {});
    await waitFor(() => connectBlocked, "CSP did not block outbound fetch");
    cases.push("CSP blocks external connections");
    window.name = "g215-results=" + JSON.stringify({ cases, metrics });
    location.reload();
  } catch (error) {
    console.error("G215_FAIL " + error.message);
  }
})();
