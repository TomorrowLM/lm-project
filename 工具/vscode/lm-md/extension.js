const vscode = require("vscode");
const {
  createMarkdownPreviewPanel,
} = require("./src/preview-panel");
const { syncSelectionToCopilot } = require("./src/copilot-selection");
const { syncSelectionToDsh } = require("./src/dsh-selection");
const { MarkdownCustomEditorProvider } = require("./src/custom-editor");
const { MarkdownChangeHistory } = require("./src/change-history");
const { PreviewStateStore } = require("./src/preview-state");
const { openSourceReview } = require("./src/source-review");
const { applyMarkdownBold } = require("./src/markdown-bold");
const { applyMarkdownDelete } = require("./src/markdown-delete");
const { getDocumentUriKey } = require("./src/document-uri");
const { MarkdownOutlineViewProvider } = require("./src/markdown-outline-view");
const { createPreviewActions } = require("./src/preview-actions");
const {
  createPreviewNavigationController,
  resolveManualPreviewTarget,
  revealPreviewLocation,
} = require("./src/preview-navigation");

const CUSTOM_EDITOR_VIEW_TYPE = "lmMd.previewEditor";

class PreviewManager {
  constructor(context, onSelection, changeHistory, onSourceReview, previewStateStore, onFormatBold, onDeleteSelection, outlineView, previewActions) {
    this.context = context;
    this.onSelection = onSelection;
    this.changeHistory = changeHistory;
    this.onSourceReview = onSourceReview;
    this.previewStateStore = previewStateStore;
    this.onFormatBold = onFormatBold;
    this.onDeleteSelection = onDeleteSelection;
    this.outlineView = outlineView;
    this.previewActions = previewActions;
    this.panels = new Map();
  }

  open(document, { preserveFocus = false } = {}) {
    const key = getDocumentUriKey(document.uri);
    const existing = this.panels.get(key);
    if (existing && !existing.disposed) {
      existing.panel.reveal(vscode.ViewColumn.Beside, preserveFocus);
      existing.update(document, this.changeHistory.get(document.uri), { immediate: true });
      return existing;
    }

    const panel = createMarkdownPreviewPanel(
      this.context,
      this.context.extensionUri,
      document,
      this.onSelection,
      this.changeHistory.get(document.uri),
      this.onSourceReview,
      this.previewStateStore,
      this.changeHistory,
      this.onFormatBold,
      this.onDeleteSelection,
      this.outlineView,
      this.previewActions,
      { preserveFocus },
    );
    this.panels.set(key, panel);
    return panel;
  }

  update(document, { immediate = false } = {}) {
    const panel = this.panels.get(getDocumentUriKey(document.uri));
    if (panel && !panel.disposed) {
      panel.update(document, this.changeHistory.get(document.uri), { immediate });
    }
  }

  async revealSourceLine(uri, line, options) {
    const panel = this.panels.get(getDocumentUriKey(uri));
    if (!panel || panel.disposed) return false;
    await panel.revealSourceLine(line, options);
    return true;
  }

  toggleToolbar() {
    for (const panel of this.panels.values()) {
      if (!panel.disposed && panel.panel.visible) {
        void panel.panel.webview.postMessage({ type: "toggleToolbar" });
      }
    }
  }
}

function activate(context) {
  const syncSelection = (uri, selection) =>
    selection?.target === "dsh"
      ? syncSelectionToDsh(vscode, uri, selection)
      : syncSelectionToCopilot(vscode, uri, selection);
  const changeHistory = new MarkdownChangeHistory(vscode.workspace.textDocuments);
  const previewStateStore = new PreviewStateStore();
  const outlineView = new MarkdownOutlineViewProvider(vscode, context.extensionUri);
  let previewNavigation;
  const sourceReview = (uri, range) => {
    previewNavigation?.suppressNextSelectionChange(uri, range.startLine);
    return openSourceReview(vscode, uri, range);
  };
  const formatBold = (uri, segments) => applyMarkdownBold(vscode, uri, segments);
  const deleteSelection = (uri, segments) => applyMarkdownDelete(vscode, uri, segments);
  const previewActions = createPreviewActions(vscode, context);
  const previewManager = new PreviewManager(
    context,
    syncSelection,
    changeHistory,
    sourceReview,
    previewStateStore,
    formatBold,
    deleteSelection,
    outlineView,
    previewActions,
  );
  const customEditorProvider = new MarkdownCustomEditorProvider(
    vscode,
    context,
    syncSelection,
    changeHistory,
    sourceReview,
    previewStateStore,
    formatBold,
    deleteSelection,
    outlineView,
    previewActions,
  );
  previewNavigation = createPreviewNavigationController(
    vscode,
    (uri, line, navigationContext) => revealPreviewLocation(
      vscode,
      uri,
      line,
      customEditorProvider,
      previewManager,
      {
        reuseOpenSourceEditor: true,
        suppressNextSelectionChange(targetUri, targetLine) {
          previewNavigation?.suppressNextSelectionChange(targetUri, targetLine);
        },
        ...navigationContext,
      },
    ),
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      "lmMd.markdownOutline",
      outlineView,
      { webviewOptions: { retainContextWhenHidden: true } },
    ),
    outlineView,
    vscode.window.registerCustomEditorProvider(
      CUSTOM_EDITOR_VIEW_TYPE,
      customEditorProvider,
      {
        supportsMultipleEditorsPerDocument: false,
        webviewOptions: { retainContextWhenHidden: true },
      },
    ),
    customEditorProvider,

    vscode.commands.registerCommand("lmMd.openPreview", async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== "markdown") {
        vscode.window.showWarningMessage("请先打开 Markdown 文件。");
        return;
      }
      previewManager.open(editor.document);
    }),

    vscode.commands.registerCommand("lmMd.openCopilotForSelection", async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== "markdown") {
        vscode.window.showWarningMessage("请先打开 Markdown 文件。");
        return;
      }

      const selections = (editor.selections || [editor.selection])
        .filter((selection) => selection && !selection.isEmpty);
      const text = selections
        .map((selection) => editor.document.getText(selection).trim())
        .filter(Boolean)
        .join("\n");
      if (!text) {
        vscode.window.showWarningMessage("请先选择 Markdown 内容。");
        return;
      }

      const ranges = selections.map((selection) => ({
        startLine: selection.start.line + 1,
        endLine: selection.end.line + 1,
      }));
      try {
        await syncSelectionToCopilot(vscode, editor.document.uri, {
          ranges,
        });
        vscode.window.showInformationMessage(
          ranges.length === 1
            ? `已同步 Markdown 第 ${ranges[0].startLine}-${ranges[0].endLine} 行到 Copilot Chat。`
            : `已同步 Markdown ${ranges.length} 处选区到 Copilot Chat。`,
        );
      } catch (error) {
        vscode.window.showErrorMessage(
          `无法打开 Copilot Chat：${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }),

    vscode.commands.registerCommand("lmMd.syncToDshForSelection", async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== "markdown") {
        vscode.window.showWarningMessage("请先在 Markdown 源码编辑器中选择内容。");
        return;
      }

      const selections = (editor.selections || [editor.selection])
        .filter((selection) => selection && !selection.isEmpty);
      if (selections.length === 0) {
        vscode.window.showWarningMessage("请先选择要同步到 DSH 的 Markdown 内容。");
        return;
      }

      const ranges = selections.map((selection) => ({
        startLine: selection.start.line + 1,
        endLine: selection.end.line + 1,
      }));
      try {
        await syncSelectionToDsh(vscode, editor.document.uri, { ranges });
        vscode.window.showInformationMessage(
          `已向 DSH 对话添加 ${ranges.length} 处引用。请在 DSH 中补充指令并发送。`,
        );
      } catch (error) {
        vscode.window.showErrorMessage(
          `无法同步到 DSH：${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }),

    vscode.commands.registerCommand("lmMd.togglePreviewToolbar", () => {
      previewManager.toggleToolbar();
      customEditorProvider.toggleToolbar();
    }),

    vscode.commands.registerCommand("lmMd.revealPreviewLocation", async () => {
      const target = await resolveManualPreviewTarget(vscode);
      if (!target) return;
      const revealed = await revealPreviewLocation(
        vscode,
        target.uri,
        target.line,
        customEditorProvider,
        previewManager,
      );
      if (!revealed) {
        vscode.window.showWarningMessage("无法定位到 Markdown 预览位置。");
      }
    }),

    vscode.window.onDidChangeTextEditorSelection((event) => {
      void previewNavigation.handleSelectionChange(event).catch((error) => {
        vscode.window.showErrorMessage(
          `预览定位失败：${error instanceof Error ? error.message : String(error)}`,
        );
      });
    }),

    vscode.window.tabGroups.onDidChangeTabs((event) => {
      previewNavigation.handleTabsChange(event);
    }),

    vscode.window.onDidChangeActiveTextEditor((editor) => {
      void previewNavigation.handleActiveTextEditorChange(editor).catch((error) => {
        vscode.window.showErrorMessage(
          `预览定位失败：${error instanceof Error ? error.message : String(error)}`,
        );
      });
    }),

    vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.document.languageId === "markdown") {
        changeHistory.record(event);
        previewManager.update(event.document);
      }
    }),
    vscode.workspace.onDidOpenTextDocument((document) => {
      if (document.languageId === "markdown") changeHistory.seed(document);
    }),
    vscode.workspace.onDidSaveTextDocument((document) => {
      if (document.languageId !== "markdown") return;
      changeHistory.markSaved(document);
      previewManager.update(document, { immediate: true });
    }),
    { dispose: () => changeHistory.dispose() },
    { dispose: () => previewStateStore.dispose() },
  );

  context.subscriptions.push({
    dispose() {
      previewManager.panels.clear();
    },
  });
}

function deactivate() {}

module.exports = { activate, deactivate };
