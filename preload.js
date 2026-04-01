const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("ideAPI", {
  openFolder: () => ipcRenderer.invoke("dialog:openFolder"),
  refreshTree: (folderPath) => ipcRenderer.invoke("tree:refresh", folderPath),
  readFile: (filePath) => ipcRenderer.invoke("file:read", filePath),
  saveFile: (filePath, content) => ipcRenderer.invoke("file:save", filePath, content),
  resolveTargetFolder: (selectedNode, rootFolder) =>
    ipcRenderer.invoke("path:resolveTargetFolder", selectedNode, rootFolder),
  createFile: (parentFolderPath, fileName) =>
    ipcRenderer.invoke("file:create", parentFolderPath, fileName),
  createFolder: (parentFolderPath, folderName) =>
    ipcRenderer.invoke("folder:create", parentFolderPath, folderName),
  deletePath: (targetPath) => ipcRenderer.invoke("path:delete", targetPath),
  executeElf: (mode, filePath) => ipcRenderer.invoke("elf:execute", mode, filePath)
});