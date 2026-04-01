const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");

let win;

function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    backgroundColor: "#181818",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadFile(path.join(__dirname, "src", "index.html"));
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

/* =========================
   Yardımcı klasör ağacı fonksiyonu
========================= */
function buildFileTree(dirPath) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  return entries
    .map((entry) => {
      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        return {
          name: entry.name,
          path: fullPath,
          type: "folder",
          children: buildFileTree(fullPath)
        };
      }

      return {
        name: entry.name,
        path: fullPath,
        type: "file"
      };
    })
    .sort((a, b) => {
      if (a.type === "folder" && b.type === "file") return -1;
      if (a.type === "file" && b.type === "folder") return 1;
      return a.name.localeCompare(b.name, "tr");
    });
}

/* =========================
   ELF çalışma ayarı
========================= */
function getElfExePath() {
  return path.join(__dirname, "runtime", "elf.exe");
}

function buildElfArgs(mode, filePath) {
  if (mode === "compile") {
    return [filePath];
  }

  if (mode === "run") {
    return [filePath];
  }

  return [filePath];
}

/* =========================
   IPC: Klasör aç
========================= */
ipcMain.handle("dialog:openFolder", async () => {
  const result = await dialog.showOpenDialog({
    properties: ["openDirectory"]
  });

  if (result.canceled || !result.filePaths.length) {
    return null;
  }

  const folderPath = result.filePaths[0];
  const tree = buildFileTree(folderPath);

  return {
    folderPath,
    tree
  };
});

/* =========================
   IPC: Ağacı yenile
========================= */
ipcMain.handle("tree:refresh", async (_event, folderPath) => {
  try {
    const tree = buildFileTree(folderPath);
    return { success: true, tree };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

/* =========================
   IPC: Dosya oku
========================= */
ipcMain.handle("file:read", async (_event, filePath) => {
  try {
    const content = fs.readFileSync(filePath, "utf-8");
    return { success: true, content };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

/* =========================
   IPC: Dosya kaydet
========================= */
ipcMain.handle("file:save", async (_event, filePath, content) => {
  try {
    fs.writeFileSync(filePath, content, "utf-8");
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

/* =========================
   IPC: hedef klasörü çöz
========================= */
ipcMain.handle("path:resolveTargetFolder", async (_event, selectedNode, rootFolder) => {
  try {
    if (!rootFolder) {
      return { success: false, error: "Kök klasör bulunamadı." };
    }

    if (!selectedNode) {
      return { success: true, folderPath: rootFolder };
    }

    if (selectedNode.type === "folder") {
      return { success: true, folderPath: selectedNode.path };
    }

    return { success: true, folderPath: path.dirname(selectedNode.path) };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

/* =========================
   IPC: Yeni dosya oluştur
========================= */
ipcMain.handle("file:create", async (_event, parentFolderPath, fileName) => {
  try {
    if (!parentFolderPath || !fs.existsSync(parentFolderPath)) {
      return { success: false, error: "Hedef klasör bulunamadı." };
    }

    if (!fileName || !fileName.trim()) {
      return { success: false, error: "Dosya adı boş olamaz." };
    }

    const cleanName = fileName.trim();
    const newFilePath = path.join(parentFolderPath, cleanName);

    if (fs.existsSync(newFilePath)) {
      return { success: false, error: "Bu isimde bir dosya zaten var." };
    }

    fs.writeFileSync(newFilePath, "", "utf-8");
    return { success: true, path: newFilePath };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

/* =========================
   IPC: Yeni klasör oluştur
========================= */
ipcMain.handle("folder:create", async (_event, parentFolderPath, folderName) => {
  try {
    if (!parentFolderPath || !fs.existsSync(parentFolderPath)) {
      return { success: false, error: "Hedef klasör bulunamadı." };
    }

    if (!folderName || !folderName.trim()) {
      return { success: false, error: "Klasör adı boş olamaz." };
    }

    const cleanName = folderName.trim();
    const newFolderPath = path.join(parentFolderPath, cleanName);

    if (fs.existsSync(newFolderPath)) {
      return { success: false, error: "Bu isimde bir klasör zaten var." };
    }

    fs.mkdirSync(newFolderPath);
    return { success: true, path: newFolderPath };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

/* =========================
   IPC: Dosya veya klasör sil
========================= */
ipcMain.handle("path:delete", async (_event, targetPath) => {
  try {
    if (!fs.existsSync(targetPath)) {
      return { success: false, error: "Silinecek öğe bulunamadı." };
    }

    const stat = fs.statSync(targetPath);

    if (stat.isDirectory()) {
      fs.rmSync(targetPath, { recursive: true, force: true });
    } else {
      fs.unlinkSync(targetPath);
    }

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

/* =========================
   IPC: ELF derle / çalıştır
========================= */
ipcMain.handle("elf:execute", async (_event, mode, filePath) => {
  return new Promise((resolve) => {
    try {
      const elfExePath = getElfExePath();

      if (!fs.existsSync(elfExePath)) {
        resolve({
          success: false,
          stdout: "",
          stderr: `elf.exe bulunamadı.\nBeklenen yol:\n${elfExePath}`
        });
        return;
      }

      if (!filePath || !fs.existsSync(filePath)) {
        resolve({
          success: false,
          stdout: "",
          stderr: "Çalıştırılacak dosya bulunamadı."
        });
        return;
      }

      const args = buildElfArgs(mode, filePath);
      const workingDirectory = path.dirname(filePath);

      const child = spawn(elfExePath, args, {
        cwd: workingDirectory,
        windowsHide: true
      });

      let stdout = "";
      let stderr = "";

      child.stdout.on("data", (data) => {
        stdout += data.toString();
      });

      child.stderr.on("data", (data) => {
        stderr += data.toString();
      });

      child.on("error", (error) => {
        resolve({
          success: false,
          stdout,
          stderr: stderr + "\n" + error.message
        });
      });

      child.on("close", (code) => {
        resolve({
          success: code === 0,
          code,
          stdout,
          stderr
        });
      });
    } catch (error) {
      resolve({
        success: false,
        stdout: "",
        stderr: error.message
      });
    }
  });
});