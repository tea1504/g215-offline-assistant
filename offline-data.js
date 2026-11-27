"use strict";

const G215Data = (() => {
  const limits = Object.freeze({
    files: 128,
    fileBytes: 32 * 1024 * 1024,
    datasetBytes: 96 * 1024 * 1024,
    lineBytes: 64 * 1024,
    datasetLines: 1_000_000
  });
  const chunkBytes = 64 * 1024;
  const offsetsPerBlock = 4096;
  const encoding = "UTF-8";

  class ImportError extends Error {}

  function fileDisplayName(file) {
    return file.webkitRelativePath || file.name;
  }

  async function nextTurn(signal) {
    signal.throwIfAborted();
    await new Promise(resolve => setTimeout(resolve, 0));
    signal.throwIfAborted();
  }

  async function readBytes(file, startByte, endByte, signal) {
    signal.throwIfAborted();
    const bytes = await file.slice(startByte, endByte).arrayBuffer();
    signal.throwIfAborted();
    return new Uint8Array(bytes);
  }

  async function buildFileIndex(file, ordinal, availableLines, signal, onBytes) {
    const label = `#${ordinal} ${fileDisplayName(file)}`;
    const decoder = new TextDecoder(encoding, { fatal: true });
    const lineOffsets = [];
    let lineCount = 0;
    let lineStart = 0;

    function appendLineStart(offset) {
      if (lineCount >= availableLines) {
        throw new ImportError(`Vượt giới hạn ${limits.datasetLines.toLocaleString("vi-VN")} dòng cho mỗi bộ dữ liệu.`);
      }
      const offsetInBlock = lineCount % offsetsPerBlock;
      if (offsetInBlock === 0) {
        // Allocate a block only when its first line is indexed.
        lineOffsets.push(new Uint32Array(offsetsPerBlock));
      }
      lineOffsets.at(-1)[offsetInBlock] = offset;
      lineCount += 1;
    }

    function validateLineSize(endByte) {
      if (endByte - lineStart > limits.lineBytes) {
        throw new ImportError(`${label} · dòng ${lineCount} vượt ${limits.lineBytes / 1024} KiB.`);
      }
    }

    if (file.size > 0) {
      appendLineStart(0);
    }
    for (let offset = 0; offset < file.size; offset += chunkBytes) {
      await nextTurn(signal);
      const end = Math.min(offset + chunkBytes, file.size);
      const bytes = await readBytes(file, offset, end, signal);
      try {
        decoder.decode(bytes, { stream: end < file.size });
      } catch (error) {
        if (error instanceof TypeError) {
          throw new ImportError(`${label} chứa byte UTF-8 không hợp lệ.`);
        }
        throw error;
      }

      for (let newline = bytes.indexOf(10); newline !== -1; newline = bytes.indexOf(10, newline + 1)) {
        const nextStart = offset + newline + 1;
        validateLineSize(nextStart);
        lineStart = nextStart;
        if (nextStart < file.size) {
          appendLineStart(nextStart);
        }
      }
      validateLineSize(end);
      onBytes(bytes.length);
    }

    return { fileId: String(ordinal), label, file, encoding, lineCount, lineOffsets };
  }

  async function buildDataset(files, signal, onProgress) {
    if (files.length < 1 || files.length > limits.files) {
      throw new ImportError(`Chọn từ 1 đến ${limits.files} tệp cho mỗi lần nhập.`);
    }
    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
    const tooLarge = files.find(file => file.size > limits.fileBytes);
    if (tooLarge) {
      throw new ImportError(`${fileDisplayName(tooLarge)} vượt giới hạn ${limits.fileBytes / 1024 ** 2} MiB mỗi tệp.`);
    }
    if (totalBytes > limits.datasetBytes) {
      throw new ImportError(`Tổng kích thước vượt ${limits.datasetBytes / 1024 ** 2} MiB.`);
    }

    const indexedFiles = [];
    let bytesRead = 0;
    let lineCount = 0;
    for (const file of files) {
      const indexed = await buildFileIndex(file, indexedFiles.length + 1, limits.datasetLines - lineCount, signal, count => {
        bytesRead += count;
        onProgress(bytesRead / totalBytes);
      });
      indexedFiles.push(indexed);
      lineCount += indexed.lineCount;
    }
    signal.throwIfAborted();
    return { formatVersion: "synthetic-utf8-lines-v1", files: indexedFiles, lineCount, totalBytes };
  }

  function lineOffset(indexed, lineIndex) {
    const block = Math.floor(lineIndex / offsetsPerBlock);
    return indexed.lineOffsets[block][lineIndex % offsetsPerBlock];
  }

  async function readLine(indexed, line, signal) {
    if (!Number.isSafeInteger(line) || line < 1 || line > indexed.lineCount) {
      throw new RangeError("Số dòng nằm ngoài phạm vi tệp.");
    }
    await nextTurn(signal);
    const startByte = lineOffset(indexed, line - 1);
    const endByte = line < indexed.lineCount ? lineOffset(indexed, line) : indexed.file.size;
    const bytes = await readBytes(indexed.file, startByte, endByte, signal);
    // Only a BOM at the beginning of the file is omitted from the displayed line.
    const decoder = new TextDecoder(indexed.encoding, { fatal: true, ignoreBOM: startByte !== 0 });
    return {
      fileId: indexed.fileId,
      startLine: line,
      endLine: line,
      startByte,
      endByte,
      text: decoder.decode(bytes)
    };
  }

  return { limits, ImportError, buildDataset, readLine };
})();
