const { app, BrowserWindow, ipcMain } = require('electron');
const { spawn, exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const processes = { gemini: [], claude: [], codex: [] };
let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 240,
    resizable: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile('index.html');
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

// ── 설치 확인 ──────────────────────────────────────
ipcMain.handle('test-agent', (event, agent) => {
  return new Promise((resolve) => {
    exec(`${agent} --version`, { timeout: 5000 }, (error) => {
      resolve({ success: !error });
    });
  });
});

// ── 창 크기 조정 ────────────────────────────────────
ipcMain.on('resize-window', (event, w, h) => {
  mainWindow.setSize(w, h);
});

// ── 프롬프트 저장소 (prompts.json) ──────────────────
const PROMPTS_FILE = path.join(__dirname, 'prompts.json');

function loadPrompts() {
  if (!fs.existsSync(PROMPTS_FILE)) return [];
  try { return JSON.parse(fs.readFileSync(PROMPTS_FILE, 'utf8')); }
  catch { return []; }
}

function savePrompts(prompts) {
  fs.writeFileSync(PROMPTS_FILE, JSON.stringify(prompts, null, 2), 'utf8');
}

ipcMain.handle('load-prompts', () => loadPrompts());

ipcMain.handle('save-prompt', (event, content) => {
  const prompts = loadPrompts();
  const title = content.trim().split('\n')[0].slice(0, 28) || '(빈 프롬프트)';
  prompts.unshift({ id: Date.now(), title, content });
  savePrompts(prompts);
  return prompts;
});

ipcMain.handle('delete-prompt', (event, id) => {
  const prompts = loadPrompts().filter(p => p.id !== id);
  savePrompts(prompts);
  return prompts;
});

// ── 터미널 실행 ─────────────────────────────────────
// cmd.exe가 창 생성을 보장하므로 cmd.exe /k 로 창을 열고,
// 그 안에서 PowerShell 스크립트 파일을 실행해 UTF-8 한글을 안전하게 처리.
ipcMain.on('run-prompt', (event, agent, promptContent) => {
  const content = promptContent.trim();
  let proc;

  if (content) {
    const ts = Date.now();
    const promptFile = path.join(os.tmpdir(), `agent_prompt_${ts}.txt`);
    const scriptFile = path.join(os.tmpdir(), `agent_run_${ts}.ps1`);

    fs.writeFileSync(promptFile, content, 'utf8');

    // PowerShell 스크립트: UTF-8 파일을 읽어 agent에 전달
    const safePrompt = promptFile.replace(/'/g, "''");
    fs.writeFileSync(
      scriptFile,
      `$p = (Get-Content -Raw -Encoding UTF8 '${safePrompt}').Trim()\n& ${agent} $p\n`,
      'utf8'
    );

    // cmd.exe로 콘솔 창을 생성하고, PowerShell로 스크립트 실행
    proc = spawn(
      'cmd.exe',
      ['/k', 'powershell.exe', '-NoExit', '-ExecutionPolicy', 'Bypass', '-File', scriptFile],
      { detached: true, stdio: 'ignore' }
    );
  } else {
    proc = spawn('cmd.exe', ['/k', agent], { detached: true, stdio: 'ignore' });
  }

  proc.unref();
  processes[agent].push(proc);
});

ipcMain.on('close-terminal', (event, agent) => {
  const list = processes[agent];
  if (list && list.length > 0) {
    const proc = list.pop();
    spawn('taskkill', ['/F', '/T', '/PID', String(proc.pid)]);
  }
});
