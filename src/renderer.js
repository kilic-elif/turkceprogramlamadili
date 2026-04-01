const openFolderBtn = document.getElementById("openFolderBtn");
const refreshTreeBtn = document.getElementById("refreshTreeBtn");
const newFileBtn = document.getElementById("newFileBtn");
const newFolderBtn = document.getElementById("newFolderBtn");
const deleteBtn = document.getElementById("deleteBtn");
const saveFileBtn = document.getElementById("saveFileBtn");
const compileBtn = document.getElementById("compileBtn");
const runBtn = document.getElementById("runBtn");

const fileTree = document.getElementById("fileTree");
const folderPathEl = document.getElementById("folderPath");
const selectedPathEl = document.getElementById("selectedPath");
const currentFileEl = document.getElementById("currentFile");
const terminalOutput = document.getElementById("terminalOutput");
const errorOutput = document.getElementById("errorOutput");
const editorContainer = document.getElementById("editorContainer");

const nameModal = document.getElementById("nameModal");
const modalTitle = document.getElementById("modalTitle");
const modalDesc = document.getElementById("modalDesc");
const modalInput = document.getElementById("modalInput");
const modalCancelBtn = document.getElementById("modalCancelBtn");
const modalOkBtn = document.getElementById("modalOkBtn");

let currentOpenedFile = null;
let currentRootFolder = null;
let selectedNode = null;
let monacoEditor = null;
let pendingModalResolver = null;

/* =========================
   Yardımcılar
========================= */
function showError(message) {
  errorOutput.textContent = message || "Henüz hata yok";
}

function showTerminal(message) {
  terminalOutput.textContent = message || "Henüz çıktı yok";
}

function clearActiveTreeItems() {
  document.querySelectorAll(".tree-item.active").forEach((item) => {
    item.classList.remove("active");
  });
}

function selectNode(node, element) {
  selectedNode = node;
  selectedPathEl.textContent = "Seçili öğe: " + node.path;
  clearActiveTreeItems();
  element.classList.add("active");
}

function getParentPath(anyPath) {
  if (!anyPath) return "";
  const normalized = anyPath.replace(/\\/g, "/");
  const lastSlash = normalized.lastIndexOf("/");
  if (lastSlash === -1) return normalized;
  return normalized.slice(0, lastSlash);
}

function getTargetFolderPath() {
  if (!currentRootFolder) return null;
  if (!selectedNode) return currentRootFolder;
  if (selectedNode.type === "folder") return selectedNode.path;
  return getParentPath(selectedNode.path);
}

/* =========================
   Modal
========================= */
function openNameModal(title, desc, placeholder = "") {
  return new Promise((resolve) => {
    pendingModalResolver = resolve;
    modalTitle.textContent = title;
    modalDesc.textContent = desc;
    modalInput.value = "";
    modalInput.placeholder = placeholder;
    nameModal.classList.remove("hidden");

    setTimeout(() => {
      modalInput.focus();
    }, 0);
  });
}

function closeNameModal(result) {
  nameModal.classList.add("hidden");

  if (pendingModalResolver) {
    pendingModalResolver(result);
    pendingModalResolver = null;
  }
}

modalCancelBtn.addEventListener("click", () => closeNameModal(null));
modalOkBtn.addEventListener("click", () => closeNameModal(modalInput.value.trim()));

modalInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") closeNameModal(modalInput.value.trim());
  if (e.key === "Escape") closeNameModal(null);
});

nameModal.addEventListener("click", (e) => {
  if (e.target === nameModal) closeNameModal(null);
});

/* =========================
   Monaco / ELF dili
========================= */
function registerElfLanguage() {
  monaco.languages.register({ id: "elf" });

  monaco.languages.setMonarchTokensProvider("elf", {
    tokenizer: {
      root: [
        [/\/\/.*$/, "comment"],
        [/".*?"/, "string"],
        [/'[^']*'/, "string"],
        [/\b\d+\b/, "number"],
        [
          /\b(eger|degilse|dongu|yaz|yazdir|degisken|fonksiyon|don|bitir|ve|veya|degil|dogru|yanlis)\b/,
          "keyword"
        ],
        [/\b[A-Za-z_çğıöşüÇĞİÖŞÜ][A-Za-z0-9_çğıöşüÇĞİÖŞÜ]*\b/, "identifier"],
        [/[+\-*/=<>!]+/, "operator"],
        [/[{}()[\]]/, "delimiter.bracket"],
        [/[;,.]/, "delimiter"]
      ]
    }
  });

  monaco.languages.setLanguageConfiguration("elf", {
    comments: {
      lineComment: "//"
    },
    brackets: [
      ["{", "}"],
      ["(", ")"],
      ["[", "]"]
    ],
    autoClosingPairs: [
      { open: "{", close: "}" },
      { open: "(", close: ")" },
      { open: "[", close: "]" },
      { open: '"', close: '"' },
      { open: "'", close: "'" }
    ],
    surroundingPairs: [
      { open: "{", close: "}" },
      { open: "(", close: ")" },
      { open: "[", close: "]" },
      { open: '"', close: '"' },
      { open: "'", close: "'" }
    ],
    indentationRules: {
      increaseIndentPattern: /^.*(\{[^}"']*|\([^\)"']*|\[[^\]"']*)$/,
      decreaseIndentPattern: /^\s*[}\])].*$/
    },
    onEnterRules: [
      {
        beforeText: /^.*\{[^}]*$/,
        action: {
          indentAction: monaco.languages.IndentAction.Indent
        }
      },
      {
        beforeText: /^\s*\}.*$/,
        action: {
          indentAction: monaco.languages.IndentAction.Outdent
        }
      }
    ]
  });

  monaco.editor.defineTheme("elf-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "E6A6C8", fontStyle: "bold" },
      { token: "string", foreground: "D8B4F8" },
      { token: "number", foreground: "F2C6DE" },
      { token: "comment", foreground: "9A8FA8", fontStyle: "italic" },
      { token: "operator", foreground: "F3BDD2" },
      { token: "identifier", foreground: "E8E0F2" },
      { token: "delimiter", foreground: "CDB4DB" },
      { token: "delimiter.bracket", foreground: "D6C0E8" }
    ],
    colors: {
      "editor.background": "#141218",
      "editorLineNumber.foreground": "#7E748C",
      "editorLineNumber.activeForeground": "#C7B7D9",
      "editorCursor.foreground": "#F3D6E4",
      "editor.selectionBackground": "#3A2F45",
      "editor.inactiveSelectionBackground": "#2B2433",
      "editor.lineHighlightBackground": "#1B1721",
      "editorIndentGuide.background1": "#312938",
      "editorIndentGuide.activeBackground1": "#51445C"
    }
  });
}

function initMonaco() {
  if (typeof require === "undefined") {
    showError("Monaco loader yüklenemedi.");
    return;
  }

  require.config({
    paths: {
      vs: "../node_modules/monaco-editor/min/vs"
    }
  });

  window.MonacoEnvironment = {
    getWorkerUrl() {
      const code = `
        self.MonacoEnvironment = { baseUrl: '../node_modules/monaco-editor/min/' };
        importScripts('../node_modules/monaco-editor/min/vs/base/worker/workerMain.js');
      `;
      return URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
    }
  };

  require(["vs/editor/editor.main"], function () {
    registerElfLanguage();

    monacoEditor = monaco.editor.create(editorContainer, {
      value: "",
      language: "elf",
      theme: "elf-dark",
      automaticLayout: true,
      fontSize: 15,
      minimap: { enabled: true },
      roundedSelection: true,
      scrollBeyondLastLine: false,
      wordWrap: "on",
      tabSize: 2,
      insertSpaces: true,
      detectIndentation: false,
      autoIndent: "full",
      formatOnPaste: true,
      formatOnType: true,
      glyphMargin: true
    });

    showTerminal("Monaco editör hazır. ELF dili tanımlandı.");
  });
}

function getLanguageFromFilePath(filePath) {
  if (!filePath) return "elf";

  const lower = filePath.toLowerCase();

  if (lower.endsWith(".elf")) return "elf";
  if (lower.endsWith(".js")) return "javascript";
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".html")) return "html";
  if (lower.endsWith(".css")) return "css";
  if (lower.endsWith(".py")) return "python";

  return "plaintext";
}

function setEditorLanguageByFilePath(filePath) {
  if (!monacoEditor) return;
  const model = monacoEditor.getModel();
  if (!model) return;

  const lang = getLanguageFromFilePath(filePath);
  monaco.editor.setModelLanguage(model, lang);
  monaco.editor.setTheme(lang === "elf" ? "elf-dark" : "vs-dark");
}

function setEditorValue(value) {
  if (monacoEditor) {
    monacoEditor.setValue(value || "");
  }
}

function getEditorValue() {
  if (!monacoEditor) return "";
  return monacoEditor.getValue();
}

function clearEditorMarkers() {
  if (!monacoEditor) return;
  const model = monacoEditor.getModel();
  if (!model) return;
  monaco.editor.setModelMarkers(model, "elf", []);
}

function parseElfError(text) {
  if (!text) return null;

  const patterns = [
    /Satir\s+(\d+),\s*Sutun\s+(\d+)/i,
    /Satır\s+(\d+),\s*Sütun\s+(\d+)/i,
    /line\s+(\d+)\s*,\s*column\s+(\d+)/i
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return {
        line: Number(match[1]),
        column: Number(match[2])
      };
    }
  }

  return null;
}

function applyErrorMarkerFromText(text) {
  if (!monacoEditor) return;

  clearEditorMarkers();

  const parsed = parseElfError(text);
  if (!parsed) return;

  const model = monacoEditor.getModel();
  if (!model) return;

  const lineCount = model.getLineCount();
  const safeLine = Math.min(Math.max(parsed.line, 1), lineCount);
  const maxColumn = model.getLineMaxColumn(safeLine);
  const safeColumn = Math.min(Math.max(parsed.column, 1), maxColumn);

  monaco.editor.setModelMarkers(model, "elf", [
    {
      startLineNumber: safeLine,
      startColumn: safeColumn,
      endLineNumber: safeLine,
      endColumn: Math.min(safeColumn + 1, maxColumn),
      message: text,
      severity: monaco.MarkerSeverity.Error
    }
  ]);

  monacoEditor.revealPositionInCenter({
    lineNumber: safeLine,
    column: safeColumn
  });

  monacoEditor.setPosition({
    lineNumber: safeLine,
    column: safeColumn
  });

  monacoEditor.focus();
}

/* =========================
   Dosya ağacı
========================= */
function renderTree(nodes, parentElement) {
  parentElement.innerHTML = "";

  nodes.forEach((node) => {
    const item = document.createElement("div");
    item.classList.add("tree-item");

    if (node.type === "folder") {
      item.classList.add("tree-folder");
      item.textContent = "📁 " + node.name;

      item.addEventListener("click", () => {
        selectNode(node, item);
      });

      parentElement.appendChild(item);

      const children = document.createElement("div");
      children.classList.add("tree-children");
      parentElement.appendChild(children);

      renderTree(node.children, children);
    } else {
      item.classList.add("tree-file");

      const isElfFile = node.name.toLowerCase().endsWith(".elf");
      if (isElfFile) {
        item.classList.add("tree-file-elf");
        item.textContent = "✨ " + node.name;
      } else {
        item.textContent = "📄 " + node.name;
      }

      item.addEventListener("click", async () => {
        selectNode(node, item);

        const result = await window.ideAPI.readFile(node.path);

        if (result.success) {
          currentOpenedFile = node.path;
          currentFileEl.textContent = node.path;
          setEditorValue(result.content);
          setEditorLanguageByFilePath(node.path);
          clearEditorMarkers();
          showError("Henüz hata yok");
          showTerminal("Dosya açıldı: " + node.name);
        } else {
          showError("Dosya okunamadı:\n" + result.error);
        }
      });

      parentElement.appendChild(item);
    }
  });
}

/* =========================
   Dosya işlemleri
========================= */
async function refreshTree() {
  if (!currentRootFolder) {
    showError("Önce bir klasör açmalısın.");
    return;
  }

  const result = await window.ideAPI.refreshTree(currentRootFolder);

  if (!result.success) {
    showError("Ağaç yenilenemedi:\n" + result.error);
    return;
  }

  renderTree(result.tree, fileTree);
  showTerminal("Klasör ağacı yenilendi.");
}

async function saveCurrentFileBeforeRun() {
  if (!currentOpenedFile) {
    showError("Önce bir dosya açmalısın.");
    return false;
  }

  const result = await window.ideAPI.saveFile(currentOpenedFile, getEditorValue());

  if (!result.success) {
    showError("Dosya kaydedilemedi:\n" + result.error);
    return false;
  }

  return true;
}

async function executeElf(mode) {
  if (!currentOpenedFile) {
    showError("Önce bir dosya açmalısın.");
    return;
  }

  const saved = await saveCurrentFileBeforeRun();
  if (!saved) return;

  clearEditorMarkers();
  showTerminal(`${mode === "compile" ? "Derleme" : "Çalıştırma"} başlatıldı...`);
  showError("Henüz hata yok");

  const result = await window.ideAPI.executeElf(mode, currentOpenedFile);

  const combinedText = [result.stderr || "", result.stdout || ""]
    .filter(Boolean)
    .join("\n");

  const terminalText =
    (result.stdout && result.stdout.trim()) ||
    (result.stderr && result.stderr.trim()) ||
    (result.success ? "İşlem başarıyla tamamlandı." : "Çıktı yok.");

  showTerminal(terminalText);

  if (!result.success) {
    showError(
      combinedText || `İşlem başarısız oldu. Çıkış kodu: ${result.code ?? "bilinmiyor"}`
    );
    applyErrorMarkerFromText(combinedText);
  } else {
    showError("Henüz hata yok");
  }
}

/* =========================
   Butonlar
========================= */
openFolderBtn.addEventListener("click", async () => {
  const result = await window.ideAPI.openFolder();

  if (!result) {
    showTerminal("Klasör açma iptal edildi.");
    return;
  }

  currentRootFolder = result.folderPath;
  selectedNode = null;
  currentOpenedFile = null;

  folderPathEl.textContent = result.folderPath;
  selectedPathEl.textContent = "Seçili öğe yok";
  currentFileEl.textContent = "Açık dosya yok";

  setEditorValue("");
  setEditorLanguageByFilePath("bos.elf");
  clearEditorMarkers();
  renderTree(result.tree, fileTree);

  showTerminal("Klasör açıldı.");
  showError("Henüz hata yok");
});

refreshTreeBtn.addEventListener("click", async () => {
  await refreshTree();
});

saveFileBtn.addEventListener("click", async () => {
  if (!currentOpenedFile) {
    showError("Kaydetmek için önce bir dosya açmalısın.");
    return;
  }

  const result = await window.ideAPI.saveFile(currentOpenedFile, getEditorValue());

  if (result.success) {
    showTerminal("Dosya kaydedildi:\n" + currentOpenedFile);
    showError("Henüz hata yok");
  } else {
    showError("Dosya kaydedilemedi:\n" + result.error);
  }
});

compileBtn.addEventListener("click", async () => {
  await executeElf("compile");
});

runBtn.addEventListener("click", async () => {
  await executeElf("run");
});

newFileBtn.addEventListener("click", async () => {
  if (!currentRootFolder) {
    showError("Önce bir klasör açmalısın.");
    return;
  }

  const targetFolder = getTargetFolderPath();
  if (!targetFolder) {
    showError("Hedef klasör bulunamadı.");
    return;
  }

  const fileName = await openNameModal(
    "Yeni Dosya",
    `Dosya şu klasörde oluşturulacak:\n${targetFolder}`,
    "ornek.elf"
  );

  if (!fileName) return;

  const result = await window.ideAPI.createFile(targetFolder, fileName);

  if (result.success) {
    showTerminal("Yeni dosya oluşturuldu:\n" + result.path);
    showError("Henüz hata yok");
    await refreshTree();
  } else {
    showError("Dosya oluşturulamadı:\n" + result.error);
  }
});

newFolderBtn.addEventListener("click", async () => {
  if (!currentRootFolder) {
    showError("Önce bir klasör açmalısın.");
    return;
  }

  const targetFolder = getTargetFolderPath();
  if (!targetFolder) {
    showError("Hedef klasör bulunamadı.");
    return;
  }

  const folderName = await openNameModal(
    "Yeni Klasör",
    `Klasör şu klasörde oluşturulacak:\n${targetFolder}`,
    "yeni-klasor"
  );

  if (!folderName) return;

  const result = await window.ideAPI.createFolder(targetFolder, folderName);

  if (result.success) {
    showTerminal("Yeni klasör oluşturuldu:\n" + result.path);
    showError("Henüz hata yok");
    await refreshTree();
  } else {
    showError("Klasör oluşturulamadı:\n" + result.error);
  }
});

deleteBtn.addEventListener("click", async () => {
  if (!selectedNode) {
    showError("Silmek için önce klasör ağacından bir öğe seçmelisin.");
    return;
  }

  const confirmed = confirm(
    `"${selectedNode.name}" silinsin mi?\n\nBu işlem geri alınamaz.`
  );
  if (!confirmed) return;

  const deletingOpenedFile = currentOpenedFile === selectedNode.path;
  const result = await window.ideAPI.deletePath(selectedNode.path);

  if (result.success) {
    showTerminal("Öğe silindi:\n" + selectedNode.path);
    showError("Henüz hata yok");

    if (deletingOpenedFile) {
      currentOpenedFile = null;
      currentFileEl.textContent = "Açık dosya yok";
      setEditorValue("");
      setEditorLanguageByFilePath("bos.elf");
      clearEditorMarkers();
    }

    selectedNode = null;
    selectedPathEl.textContent = "Seçili öğe yok";
    await refreshTree();
  } else {
    showError("Silme işlemi başarısız:\n" + result.error);
  }
});

/* =========================
   Başlat
========================= */
window.addEventListener("DOMContentLoaded", () => {
  initMonaco();
});