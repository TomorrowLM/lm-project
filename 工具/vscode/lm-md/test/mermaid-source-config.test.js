const test = require("node:test");
const assert = require("node:assert/strict");
const { configureMermaidSource } = require("../src/mermaid-source-config");

test("converts long flowchart node, decision, edge, and subgraph labels to auto-wrapped Markdown strings", () => {
  const source = [
    "flowchart TD",
    "  S[异步生成器对象 stream<br/>（是一种异步迭代器）] -->|调用 __anext__| A[可等待对象 A<br/>Python 创建，用于推进生成器并获取下一项]",
    "  A --> B{当前成员/组织是否已关闭弹窗}",
    "  subgraph 移动基座[前置流程队列与赠送资格]",
    "    C[Service 查询组织赠送资格]",
    "  end",
  ].join("\n");
  const original = source;

  const configured = configureMermaidSource(source);

  assert.match(configured, /^---\nconfig:\n  htmlLabels: false\n---\nflowchart TD/m);
  assert.match(configured, /S\["`异步生成器对象 stream\n（是一种异步迭代器）`"\]/);
  assert.match(configured, /A\["`可等待对象 A\nPython 创建，用于推进生成器并获取下一项`"\]/);
  assert.match(configured, /-- "`调用 \\_\\_anext\\_\\_`" -->/);
  assert.match(configured, /B\{"`当前成员\/组织是否已关闭弹窗`"\}/);
  assert.match(configured, /subgraph 移动基座\["`前置流程队列与赠送资格`"\]/);
  assert.equal(source, original, "render-time configuration must not mutate the Markdown source");
});

test("preserves existing Mermaid frontmatter and leaves ER diagram labels unchanged", () => {
  const source = [
    "---",
    "title: Gift flow",
    "config:",
    "  flowchart:",
    "    nodeSpacing: 80",
    "---",
    "graph TB",
    "  A[PC算粒页] --> B[本地 mock 实现]",
  ].join("\n");

  const configured = configureMermaidSource(source);

  assert.match(configured, /config:\n  flowchart:\n    nodeSpacing: 80\n  htmlLabels: false/);
  assert.match(configured, /A\["`PC算粒页`"\] --> B\["`本地 mock 实现`"\]/);

  const erDiagram = "erDiagram\n  STUDENT ||--o{ CLASS : 包含";
  const configuredErDiagram = configureMermaidSource(erDiagram);
  assert.match(configuredErDiagram, /^---\nconfig:\n  htmlLabels: false\n---\nerDiagram/m);
  assert.equal(configuredErDiagram, `---\nconfig:\n  htmlLabels: false\n---\n${erDiagram}`);
});
