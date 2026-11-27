"use strict";

const byId = id => document.getElementById(id);
const filesInput = byId("files");
const directoryInput = byId("directory");
const importProgress = byId("import-progress");
const progress = byId("progress");
const percent = byId("percent");
const importStatus = byId("import-status");
const datasetStatus = byId("dataset-status");
const datasetFiles = byId("dataset-files");
const lookupFields = byId("lookup-fields");
const fileSelect = byId("lookup-file");
const lineInput = byId("lookup-line");
const cancelLookupButton = byId("cancel-lookup");
const lookupStatus = byId("lookup-status");
const evidence = byId("evidence");
const evidenceLocation = byId("evidence-location");
const evidenceText = byId("evidence-text");

let dataset = null;
let datasetVersion = 0;
let currentImport = null;
let currentLookup = null;

function showProgress(fraction) {
  progress.value = fraction;
  percent.textContent = `${Math.floor(fraction * 100)}%`;
}

function cancelImport() {
  currentImport?.abort();
  currentImport = null;
  importProgress.hidden = true;
  showProgress(0);
}

function clearLookup(message = "") {
  currentLookup?.abort();
  currentLookup = null;
  cancelLookupButton.hidden = true;
  lookupStatus.textContent = message;
  evidence.hidden = true;
  evidenceLocation.textContent = "";
  evidenceText.textContent = "";
}

function updateLineInput() {
  const file = dataset?.files.find(item => item.fileId === fileSelect.value);
  lineInput.value = "";
  lineInput.max = file?.lineCount ?? 0;
  lookupFields.disabled = !file?.lineCount;
}

function showDataset() {
  const files = dataset?.files ?? [];
  datasetStatus.textContent = dataset
    ? `Phiên bản ${dataset.datasetVersion} · ${files.length} tệp · ${dataset.lineCount} dòng · 0 dòng bỏ qua.`
    : "Chưa có bộ dữ liệu.";
  datasetFiles.replaceChildren();
  fileSelect.replaceChildren();
  for (const file of files) {
    const item = document.createElement("li");
    item.textContent = `${file.label} · ${file.encoding} · ${file.lineCount} dòng`;
    datasetFiles.append(item);

    const option = document.createElement("option");
    option.textContent = file.label;
    option.value = file.fileId;
    option.disabled = file.lineCount === 0;
    fileSelect.append(option);
  }
  fileSelect.selectedIndex = files.findIndex(file => file.lineCount > 0);
  datasetFiles.hidden = files.length === 0;
  updateLineInput();
}

async function importFiles(files) {
  cancelImport();
  const task = new AbortController();
  currentImport = task;
  importProgress.hidden = false;
  importStatus.textContent = "Đang lập chỉ mục dòng…";
  try {
    const candidate = await G215Data.buildDataset(files, task.signal, fraction => {
      if (currentImport === task) {
        showProgress(fraction);
      }
    });
    if (currentImport !== task || task.signal.aborted) {
      return;
    }

    clearLookup();
    datasetVersion += 1;
    dataset = { ...candidate, datasetVersion };
    showDataset();
    importStatus.textContent = "Đã nhập xong.";
  } catch (error) {
    if (currentImport === task) {
      importStatus.textContent = error instanceof G215Data.ImportError
        ? error.message
        : "Nhập tệp thất bại. Hãy thử chọn lại tệp.";
    }
  } finally {
    if (currentImport === task) {
      cancelImport();
    }
  }
}

async function lookupLine(event) {
  event.preventDefault();
  clearLookup();
  const activeDataset = dataset;
  const file = activeDataset?.files.find(item => item.fileId === fileSelect.value);
  const line = lineInput.valueAsNumber;
  if (!file || !Number.isSafeInteger(line) || line < 1 || line > file.lineCount) {
    lookupStatus.textContent = "Chọn tệp và nhập số dòng trong phạm vi.";
    return;
  }

  const task = new AbortController();
  currentLookup = task;
  cancelLookupButton.hidden = false;
  lookupStatus.textContent = "Đang đọc dòng…";
  try {
    const result = await G215Data.readLine(file, line, task.signal);
    if (currentLookup !== task || dataset !== activeDataset || task.signal.aborted) {
      return;
    }
    evidenceLocation.textContent = `${file.label} · dòng ${result.startLine} · byte [${result.startByte}, ${result.endByte})`;
    evidenceText.textContent = result.text;
    evidence.hidden = false;
    lookupStatus.textContent = "Đã đọc dòng.";
  } catch {
    if (currentLookup === task) {
      lookupStatus.textContent = "Không đọc được dòng từ tệp đã chọn.";
    }
  } finally {
    if (currentLookup === task) {
      currentLookup = null;
      cancelLookupButton.hidden = true;
    }
  }
}

function clearSession() {
  cancelImport();
  clearLookup();
  filesInput.value = "";
  directoryInput.value = "";
  importStatus.textContent = "";
  dataset = null;
  datasetVersion = 0;
  showDataset();
}

const { limits } = G215Data;
byId("limits").textContent =
  `Tối đa ${limits.files} tệp, ${limits.fileBytes / 1024 ** 2} MiB mỗi tệp, ` +
  `${limits.datasetBytes / 1024 ** 2} MiB và ${limits.datasetLines.toLocaleString("vi-VN")} dòng mỗi lần nhập. ` +
  `Mỗi dòng tối đa ${limits.lineBytes / 1024} KiB.`;
function importSelection(event) {
  const input = event.currentTarget;
  const files = Array.from(input.files);
  input.value = "";
  if (files.length > 0) {
    void importFiles(files);
  }
}

filesInput.addEventListener("change", importSelection);
directoryInput.addEventListener("change", importSelection);
byId("cancel-import").addEventListener("click", () => {
  cancelImport();
  importStatus.textContent = "Đã hủy lần nhập.";
});
fileSelect.addEventListener("change", () => {
  clearLookup();
  updateLineInput();
});
byId("lookup").addEventListener("submit", lookupLine);
cancelLookupButton.addEventListener("click", () => clearLookup("Đã hủy tra cứu."));
byId("clear-session").addEventListener("click", () => {
  clearSession();
  importStatus.textContent = "Đã xóa dữ liệu phiên.";
});
window.addEventListener("pagehide", clearSession);
clearSession();
