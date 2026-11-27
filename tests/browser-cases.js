"use strict";

// This script runs only in a temporary copy of the page created by run-edge.cjs.
function reportFailure(error) {
  console.error("G215_FAIL " + JSON.stringify({
    message: error instanceof Error ? error.message : String(error),
    stack: error?.stack
  }));
}

window.addEventListener("error", event => reportFailure(event.error ?? event.message));
window.addEventListener("unhandledrejection", event => reportFailure(event.reason));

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

  function selectFiles(inputId, files) {
    setFiles(inputId, files);
    el(inputId).dispatchEvent(new Event("change"));
  }

  const choose = (...files) => selectFiles("files", files);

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

  function holdSlice(file, operation) {
    const originalSlice = File.prototype.slice;
    const originalOperation = G215Data[operation];
    let release;
    let started = false;
    let calls = 0;
    let task;
    const gate = new Promise(resolve => { release = resolve; });
    G215Data[operation] = (...args) => {
      G215Data[operation] = originalOperation;
      task = originalOperation(...args);
      return task;
    };
    File.prototype.slice = function (...args) {
      const part = originalSlice.apply(this, args);
      if (this === file && ++calls === 1) {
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
      calls: () => calls,
      finish: async () => {
        release();
        await task.catch(() => {});
        File.prototype.slice = originalSlice;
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
    assert(state().includes("128 tệp · 1.000.000 dòng") && el("evidence").hidden, "Replacement did not activate atomically");
    assert(el("lookup-line").max === "540000", "Large file line count changed");
    const fileList = el("dataset-files");
    assert(fileList.children.length === 128 && fileList.firstElementChild.textContent.endsWith("540.000 dòng"),
      "Dataset list is incomplete or line count is not formatted correctly");
    const heightLimit = 12 * parseFloat(getComputedStyle(document.documentElement).fontSize);
    assert(fileList.offsetHeight <= heightLimit && fileList.scrollHeight > fileList.clientHeight &&
      getComputedStyle(fileList).overflowY === "auto", "The list should scroll within 12rem");
    assert(fileList.tabIndex === 0, "The scrollable file list is not in the tab order");
    metrics.datasetFilesHeightPx = fileList.clientHeight;
    await showLine(1, longRecord, "[0, 65536)");
    const blockBoundary = longRecord.length + 4095 * wideRecord.length;
    await showLine(4097, wideRecord, `[${blockBoundary}, ${blockBoundary + wideRecord.length})`);
    await showLine(540_000, narrowRecord, `[${largeA.size - narrowRecord.length}, ${largeA.size})`);
    assert(frameCount >= 2, "No recurring animation frames during heavy import");
    metrics.framesDuringImport = frameCount;
    metrics.maxFrameGapMs = Math.round(maxFrameGapMs);
    metrics.maxSampledJsHeapIncrease = maxJsHeap === null ? null : maxJsHeap - initialJsHeap;
    cases.push("96 MiB, 128 files and 1,000,000 lines import responsively with exact byte ranges");

    // Cuộn bộ hiện tại trước khi kiểm tra hủy nhập và thay bộ dữ liệu.
    fileList.scrollTop = 1500;
    const viTriCuonTruocKhiNhap = fileList.scrollTop;
    assert(viTriCuonTruocKhiNhap > 0, "Chưa cuộn được danh sách của bộ hiện tại");
    const pendingImport = holdSlice(largeA, "buildDataset");
    selectFiles("directory", [largeA]);
    await waitFor(pendingImport.started, "Import read was not held");
    const cancelImport = el("cancel-import");
    cancelImport.focus();
    const slicesBeforeCancel = pendingImport.calls();
    const cancelStarted = performance.now();
    cancelImport.click();
    metrics.cancelUiMs = Number((performance.now() - cancelStarted).toFixed(2));
    assert(document.activeElement === el("directory"), "Cancel import did not restore focus to the picker");
    await pendingImport.finish();
    assert(slicesBeforeCancel === 1 && pendingImport.calls() === slicesBeforeCancel, "Import continued slicing after cancellation");
    assert(state().includes("Phiên bản 4") && el("import-status").textContent.includes("Đã hủy"),
      "Canceled import published data or changed its status");
    assert(fileList.scrollTop === viTriCuonTruocKhiNhap, "Hủy nhập làm đổi vị trí cuộn của bộ đang dùng");
    cases.push("Cancel import restores focus and schedules no more slices");

    let pendingLookup = holdSlice(largeA, "readLine");
    lookup(1);
    await waitFor(pendingLookup.started, "Lookup read was not held");
    el("cancel-lookup").focus();
    el("cancel-lookup").click();
    assert(document.activeElement === el("lookup-line"), "Cancel lookup did not restore focus to the line input");
    await pendingLookup.finish();
    assert(el("evidence").hidden && el("lookup-status").textContent.includes("Đã hủy"), "Canceled lookup published evidence");
    pendingLookup = holdSlice(largeA, "readLine");
    lookup(1);
    await waitFor(pendingLookup.started, "Old lookup was not held");
    // Giữ bộ mới đủ dài để kiểm tra thao tác đặt lại vị trí cuộn.
    const cacTepRongCuaBoMoi = Array.from({ length: 127 }, (_, index) => new File([], `tep-rong-${index}.txt`));
    choose(short, ...cacTepRongCuaBoMoi);
    await waitFor(() => state().includes("Phiên bản 5 · 128 tệp"), "Replacement failed");
    assert(fileList.scrollHeight > fileList.clientHeight, "Danh sách mới phải đủ dài để cuộn");
    assert(fileList.scrollTop === 0, "Danh sách mới chưa cuộn về mục #1");
    await showLine(1, "mới\n", "[0, 6)");
    await pendingLookup.finish();
    assert(el("evidence-text").textContent === "mới\n", "Stale lookup overwrote the new result");
    cases.push("Canceled and old lookups cannot overwrite current results");

    const relativeName = "Synthetic/<b>/demo.txt";
    const folderFiles = [childFile("Synthetic/billing", "b\n"), childFile("Synthetic/Billing", "a\n"),
      childFile("Synthetic/<b>", "語\r\n"), childFile("Synthetic", "extra", "extra.csv")];
    const expectedFolderLabels = [
      `#1 ${relativeName}`, "#2 Synthetic/Billing/demo.txt", "#3 Synthetic/billing/demo.txt", "#4 Synthetic/extra.csv"
    ];
    const lookupLabels = () => Array.from(el("lookup-file").options, option => option.textContent).join("|");
    assert(el("directory").webkitdirectory, "Directory picker is not enabled");
    selectFiles("directory", folderFiles);
    await waitFor(() => state().includes("Phiên bản 6 · 4 tệp"), "Directory import did not include all files");
    assert(lookupLabels() === expectedFolderLabels.join("|"), "Relative paths were not sorted");
    selectFiles("directory", [...folderFiles].reverse());
    await waitFor(() => state().includes("Phiên bản 7 · 4 tệp"), "Could not import the reverse folder order");
    assert(lookupLabels() === expectedFolderLabels.join("|"), "Reordered selection changed directory file IDs");
    const folderItem = el("dataset-files").firstElementChild;
    assert(folderItem.textContent.startsWith(`#1 ${relativeName} · `) && folderItem.childElementCount === 0,
      "Path is missing or rendered as HTML in the dataset list");
    await showLine(1, "語\r\n", "[0, 5)");
    assert(el("evidence-location").textContent.startsWith(`#1 ${relativeName} · `) &&
      el("evidence-location").childElementCount === 0, "Relative path is missing or rendered as HTML in evidence");
    cases.push("Directory paths and file IDs are sorted consistently, with nested paths rendered as text");

    const savedState = state();
    for (const inputId of ["files", "directory"]) {
      selectFiles(inputId, []);
      assert(el("import-status").textContent === "Không có tệp nào được chọn.", "Empty selection retained the previous status");
      assert(state() === savedState && !el("evidence").hidden, "Empty selection changed the active dataset or evidence");
    }
    cases.push("Zero-file selections show feedback and preserve the active dataset");

    choose(new File([], "empty-a.txt"), new File([], "empty-b.txt"));
    await waitFor(() => state().includes("Phiên bản 8 · 2 tệp · 0 dòng"), "All-empty dataset did not activate");
    assert(el("lookup-fields").disabled && el("lookup-file").selectedIndex === -1 &&
      Array.from(el("lookup-file").options).every(option => option.disabled) && el("evidence").hidden,
      "All-empty dataset allows lookup or retained old evidence");
    cases.push("All-empty dataset activates with zero lines and lookup disabled");

    const replacedImport = holdSlice(largeA, "buildDataset");
    choose(largeA);
    await waitFor(replacedImport.started, "Superseded import read was not held");
    const emptyDatasetState = state();
    selectFiles("directory", []);
    assert(el("import-status").textContent.includes("Không có tệp nào được chọn") && !el("import-progress").hidden &&
      state() === emptyDatasetState, "Empty selection disturbed a pending import");
    choose(short);
    await waitFor(() => state().includes("Phiên bản 9 · 1 tệp · 1 dòng"), "Replacement import did not finish");
    await showLine(1, "mới\n", "[0, 6)");
    await replacedImport.finish();
    assert(state().includes("Phiên bản 9") && el("evidence-text").textContent === "mới\n" &&
      el("import-status").textContent === "Đã nhập xong." && replacedImport.calls() === 1,
      "Superseded import changed the replacement or continued reading");
    cases.push("A new import cancels a held import and publishes only the replacement");

    setFiles("files", [demo]);
    setFiles("directory", folderFiles);
    el("clear-session").click();
    assert(state() === "Chưa có bộ dữ liệu." && el("evidence-text").textContent === "", "Clear retained data");
    assert(!el("files").files.length && !el("directory").files.length, "Clear retained file or directory selections");
    cases.push("Clear session removes file and folder selections and visible results");
    choose(demo);
    await waitFor(() => state().includes("Phiên bản 1"), "Could not reimport after clear");
    await showLine(1, fixture.split("\n")[0] + "\n", "[0, 52)");

    async function clearDuringImport(clear, expectedStatus) {
      const heldImport = holdSlice(largeA, "buildDataset");
      choose(largeA);
      await waitFor(heldImport.started, "Import read was not held before session cleanup");
      setFiles("files", [demo]);
      setFiles("directory", folderFiles);
      clear();
      await heldImport.finish();
      assert(state() === "Chưa có bộ dữ liệu." && el("lookup-fields").disabled && el("dataset-files").hidden &&
        !el("dataset-files").children.length && !el("lookup-file").options.length && el("evidence").hidden &&
        el("evidence-text").textContent === "" && el("evidence-location").textContent === "" &&
        !el("lookup-status").textContent && el("import-progress").hidden && el("progress").value === 0 &&
        !el("files").files.length && !el("directory").files.length &&
        el("import-status").textContent === expectedStatus && heldImport.calls() === 1,
        "Session cleanup left data visible or allowed the canceled import to resume");
      choose(demo);
      await waitFor(() => state().includes("Phiên bản 1"), "Cleanup did not reset the dataset version");
      await showLine(1, fixture.split("\n")[0] + "\n", "[0, 52)");
    }

    await clearDuringImport(() => el("clear-session").click(), "Đã xóa dữ liệu phiên.");
    cases.push("Clear session during an import aborts the read and resets the session");
    await clearDuringImport(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })), "");
    cases.push("Pagehide during an import clears the session and blocks stale reads");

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
    reportFailure(error);
  }
})();
