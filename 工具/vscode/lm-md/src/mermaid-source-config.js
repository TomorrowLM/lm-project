const FLOWCHART_NODE = /([\p{L}_][\p{L}\p{N}_.-]*)(\s*)(\[|\{)/gu;

function toMarkdownString(value) {
  const normalized = String(value || "").replace(/<br\s*\/?\s*>/gi, "\n").trim();
  if (!normalized || /["`]/.test(normalized) || /<(?!br\s*\/?\s*>)/i.test(normalized)) return null;
  if (/[\[\]{}]/.test(normalized)) return null;

  // Preserve punctuation as literal label text inside Mermaid's Markdown strings.
  const escaped = normalized.replace(/\\/g, "\\\\").replace(/([*_~])/g, "\\$1");
  return `"\`${escaped}\`"`;
}

function transformFlowchartLine(line) {
  if (!line.trim() || /^\s*%%/.test(line)) return line;
  const commentStart = line.indexOf("%%");
  const diagramLine = commentStart < 0 ? line : line.slice(0, commentStart);
  const comment = commentStart < 0 ? "" : line.slice(commentStart);

  let output = "";
  let cursor = 0;
  FLOWCHART_NODE.lastIndex = 0;
  let match;
  while ((match = FLOWCHART_NODE.exec(diagramLine))) {
    const [, id, spacing, open] = match;
    const closing = open === "[" ? "]" : "}";
    const labelStart = FLOWCHART_NODE.lastIndex;
    const labelEnd = diagramLine.indexOf(closing, labelStart);
    if (labelEnd < 0) continue;

    const rawLabel = diagramLine.slice(labelStart, labelEnd);
    const markdownLabel = toMarkdownString(rawLabel);
    if (markdownLabel) {
      output += diagramLine.slice(cursor, match.index) + id + spacing + open + markdownLabel + closing;
    } else {
      output += diagramLine.slice(cursor, labelEnd + closing.length);
    }
    cursor = labelEnd + closing.length;
    FLOWCHART_NODE.lastIndex = cursor;
  }
  output += diagramLine.slice(cursor);

  output = output.replace(/(-->|-\.->|==>)\s*\|([^|\r\n]+)\|/g, (edge, type, label) => {
    const markdownLabel = toMarkdownString(label);
    if (!markdownLabel) return edge;
    if (type === "-->") return `-- ${markdownLabel} -->`;
    if (type === "-.->") return `-. ${markdownLabel} .->`;
    return `== ${markdownLabel} ==>`;
  });
  return output + comment;
}

function addSvgLabelConfig(lines, hasFrontmatter, closingIndex) {
  if (!hasFrontmatter) return `---\nconfig:\n  htmlLabels: false\n---\n${lines.join("\n")}`;
  if (closingIndex < 0) return lines.join("\n");

  const frontmatter = lines.slice(1, closingIndex);
  const configIndex = frontmatter.findIndex((line) => /^config\s*:\s*(?:#.*)?$/.test(line));
  if (configIndex < 0) {
    frontmatter.push("config:", "  htmlLabels: false");
  } else {
    const endIndex = frontmatter.findIndex((line, index) => index > configIndex && /^\S/.test(line));
    const sectionEnd = endIndex < 0 ? frontmatter.length : endIndex;
    const htmlLabelsIndex = frontmatter.findIndex((line, index) => index > configIndex && index < sectionEnd && /^\s+htmlLabels\s*:/.test(line));
    if (htmlLabelsIndex >= 0) frontmatter[htmlLabelsIndex] = frontmatter[htmlLabelsIndex].replace(/^([\s]*htmlLabels\s*:\s*).*$/, "$1false");
    else frontmatter.splice(sectionEnd, 0, "  htmlLabels: false");
  }
  return [...lines.slice(0, 1), ...frontmatter, ...lines.slice(closingIndex)].join("\n");
}

function configureMermaidSource(source) {
  const lines = String(source || "").split(/\r?\n/);
  const hasFrontmatter = lines[0]?.trim() === "---";
  const closingIndex = hasFrontmatter
    ? lines.findIndex((line, index) => index > 0 && line.trim() === "---")
    : -1;
  const contentStart = hasFrontmatter && closingIndex >= 0 ? closingIndex + 1 : 0;
  const diagramIndex = lines.findIndex((line, index) => index >= contentStart && line.trim() && !line.trim().startsWith("%%"));
  const diagramType = lines[diagramIndex]?.trim();
  const isFlowchart = /^(?:flowchart|graph)\b/i.test(diagramType || "");
  const isErDiagram = diagramType === "erDiagram";
  if (!isFlowchart && !isErDiagram) return source;

  if (isFlowchart) {
    const commentStart = hasFrontmatter && closingIndex >= 0 ? closingIndex + 1 : 0;
    for (let index = Math.max(diagramIndex, commentStart); index < lines.length; index += 1) {
      lines[index] = transformFlowchartLine(lines[index]);
    }
  }

  return addSvgLabelConfig(lines, hasFrontmatter, closingIndex);
}

module.exports = { configureMermaidSource };
