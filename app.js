"use strict";

const byId = id => document.getElementById(id);
const filesInput = byId("files");
const directoryInput = byId("directory");
const clearSessionButton = byId("clear-session");
const importProgress = byId("import-progress");
const cancelImportButton = byId("cancel-import");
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
const lineFormat = new Intl.NumberFormat("vi-VN");

let dataset = null;
let datasetVersion = 0;
let currentImport = null;
let currentLookup = null;

function showProgress(fraction) {
  progress.value = fraction;
  percent.textContent = `${Math.floor(fraction * 100)}%`;
}

function cancelImport() {
  const task = currentImport;
  currentImport = null;
  task?.controller.abort();
  if (document.activeElement === cancelImportButton) {
    task?.input.focus();
  }
  importProgress.hidden = true;
  showProgress(0);
}

function hideLookupCancel(focusTarget) {
  if (document.activeElement === cancelLookupButton) {
    focusTarget.focus();
  }
  cancelLookupButton.hidden = true;
}

function clearLookup(message = "", focusTarget = lineInput) {
  currentLookup?.abort();
  currentLookup = null;
  hideLookupCancel(focusTarget);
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
    ? `Phiên bản ${dataset.datasetVersion} · ${files.length} tệp · ${lineFormat.format(dataset.lineCount)} dòng · 0 dòng bỏ qua.`
    : "Chưa có bộ dữ liệu.";
  datasetFiles.replaceChildren();
  fileSelect.replaceChildren();
  for (const file of files) {
    const item = document.createElement("li");
    item.textContent = `${file.label} · ${file.encoding} · ${lineFormat.format(file.lineCount)} dòng`;
    datasetFiles.append(item);

    const option = document.createElement("option");
    option.textContent = file.label;
    option.value = file.fileId;
    option.disabled = file.lineCount === 0;
    fileSelect.append(option);
  }
  fileSelect.selectedIndex = files.findIndex(file => file.lineCount > 0);
  datasetFiles.hidden = files.length === 0;
  // Sau khi nhập thành công bộ mới, danh sách cuộn về mục #1.
  datasetFiles.scrollTop = 0;
  updateLineInput();
}

async function importFiles(files, input) {
  cancelImport();
  const controller = new AbortController();
  const task = { controller, input };
  currentImport = task;
  importProgress.hidden = false;
  importStatus.textContent = "Đang lập chỉ mục dòng…";
  try {
    const candidate = await G215Data.buildDataset(files, controller.signal, fraction => {
      if (currentImport === task) {
        showProgress(fraction);
      }
    });
    // A replacement or session clear can supersede an in-flight read.
    if (currentImport !== task || controller.signal.aborted) {
      return;
    }

    clearLookup("", input);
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
      hideLookupCancel(lineInput);
    }
  }
}

function clearSession() {
  cancelImport();
  clearLookup("", clearSessionButton);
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
  `${limits.datasetBytes / 1024 ** 2} MiB và ${lineFormat.format(limits.datasetLines)} dòng mỗi lần nhập. ` +
  `Mỗi dòng tối đa ${limits.lineBytes / 1024} KiB.`;
function importSelection(event) {
  const input = event.currentTarget;
  const files = Array.from(input.files);
  input.value = "";
  if (files.length === 0) {
    importStatus.textContent = currentImport
      ? "Không có tệp nào được chọn. Lần nhập đang chạy vẫn tiếp tục."
      : "Không có tệp nào được chọn.";
    return;
  }
  if (input === directoryInput && files.length <= limits.files) {
    files.sort((first, second) => {
      const firstPath = first.webkitRelativePath || first.name;
      const secondPath = second.webkitRelativePath || second.name;
      if (firstPath === secondPath) {
        return 0;
      }
      return firstPath < secondPath ? -1 : 1;
    });
  }
  void importFiles(files, input);
}

filesInput.addEventListener("change", importSelection);
directoryInput.addEventListener("change", importSelection);
cancelImportButton.addEventListener("click", () => {
  cancelImport();
  importStatus.textContent = "Đã hủy lần nhập.";
});
fileSelect.addEventListener("change", () => {
  clearLookup();
  updateLineInput();
});
byId("lookup").addEventListener("submit", lookupLine);
cancelLookupButton.addEventListener("click", () => clearLookup("Đã hủy tra cứu."));
clearSessionButton.addEventListener("click", () => {
  clearSession();
  importStatus.textContent = "Đã xóa dữ liệu phiên.";
});
window.addEventListener("pagehide", clearSession);
clearSession();
