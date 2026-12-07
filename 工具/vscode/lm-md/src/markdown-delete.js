function lineOffsets(source) {
  const offsets = [0];
  for (let index = 0; index < source.length; index += 1) {
    if (source[index] === "\n") offsets.push(index + 1);
  }
  return offsets;
}

function getLineRange(source, offsets, startLine, endLine) {
  if (!Number.isInteger(startLine) || !Number.isInteger(endLine) ||
      startLine < 1 || endLine < startLine || endLine > offsets.length) {
    throw new Error("删除选区无效");
  }
  const startOffset = offsets[startLine - 1];
  let endOffset = offsets[endLine] ?? source.length;
  if (endOffset > startOffset && source[endOffset - 1] === "\n") endOffset -= 1;
  if (endOffset > startOffset && source[endOffset - 1] === "\r") endOffset -= 1;
  return { startOffset, endOffset };
}

function findUniqueOccurrence(source, segment, offsets) {
  const text = String(segment?.text || "").trim();
  if (!text) throw new Error("删除选区无效");
  const { startOffset, endOffset } = getLineRange(
    source,
    offsets,
    segment.startLine,
    segment.endLine,
  );
  const sourceText = source.includes("\r\n")
    ? text.replace(/\r?\n/g, "\r\n")
    : text.replace(/\r\n/g, "\n");
  const first = source.indexOf(sourceText, startOffset);
  if (first < 0 || first + sourceText.length > endOffset) {
    throw new Error("无法在对应源码范围内定位所选文字");
  }
  const next = source.indexOf(sourceText, first + 1);
  if (next >= 0 && next + sourceText.length <= endOffset) {
    throw new Error("所选文字在源码范围内出现多次，无法安全删除");
  }

  return { startOffset: first, endOffset: first + sourceText.length };
}

function isEscaped(source, index) {
  let slashes = 0;
  for (let cursor = index - 1; cursor >= 0 && source[cursor] === "\\"; cursor -= 1) {
    slashes += 1;
  }
  return slashes % 2 === 1;
}

function matchingLinkEnd(source, openParen, maxEnd) {
  let depth = 0;
  for (let index = openParen; index < Math.min(source.length, maxEnd); index += 1) {
    if (isEscaped(source, index)) continue;
    if (source[index] === "(") depth += 1;
    if (source[index] === ")") {
      depth -= 1;
      if (depth === 0) return index + 1;
    }
    if (source[index] === "\n" && depth === 1) return -1;
  }
  return -1;
}

function expandMarkdownWrapper(source, span, scopeEnd) {
  let { startOffset, endOffset } = span;

  for (const marker of ["**", "__"]) {
    if (source.slice(startOffset - marker.length, startOffset) === marker &&
        source.slice(endOffset, endOffset + marker.length) === marker &&
        !isEscaped(source, startOffset - marker.length)) {
      startOffset -= marker.length;
      endOffset += marker.length;
      break;
    }
  }

  if (source[startOffset - 1] === "[" && source[endOffset] === "]" && source[endOffset + 1] === "(") {
    const linkEnd = matchingLinkEnd(source, endOffset + 2, scopeEnd);
    if (linkEnd > 0) {
      startOffset -= 1;
      endOffset = linkEnd;
    }
  }

  return { startOffset, endOffset };
}

function createMarkdownDeleteEdits(markdown, segments) {
  const source = String(markdown ?? "");
  if (!Array.isArray(segments) || segments.length === 0) throw new Error("删除选区无效");

  const offsets = lineOffsets(source);
  const edits = segments
    .map((segment) => {
      const span = findUniqueOccurrence(source, segment, offsets);
      const { endOffset: scopeEnd } = getLineRange(source, offsets, segment.startLine, segment.endLine);
      return expandMarkdownWrapper(source, span, scopeEnd);
    })
    .sort((left, right) => left.startOffset - right.startOffset || left.endOffset - right.endOffset);

  for (let index = 1; index < edits.length; index += 1) {
    if (edits[index].startOffset < edits[index - 1].endOffset) {
      throw new Error("删除选区重叠，已取消整次操作");
    }
  }
  return edits;
}

async function applyMarkdownDelete(vscode, documentUri, segments) {
  const document = await vscode.workspace.openTextDocument(documentUri);
  const spans = createMarkdownDeleteEdits(document.getText(), segments);
  const edit = new vscode.WorkspaceEdit();
  for (const span of spans) {
    edit.delete(document.uri, new vscode.Range(
      document.positionAt(span.startOffset),
      document.positionAt(span.endOffset),
    ));
  }
  const applied = await vscode.workspace.applyEdit(edit);
  if (!applied) throw new Error("VS Code 未能应用删除修改");
}

module.exports = { applyMarkdownDelete, createMarkdownDeleteEdits };
