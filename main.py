import tkinter as tk
import subprocess

processes = []

def run_terminal():
    proc = subprocess.Popen(
        ["cmd.exe", "/k", "codex"],
        creationflags=subprocess.CREATE_NEW_CONSOLE,
    )
    processes.append(proc)

def close_terminal():
    if processes:
        proc = processes.pop()
        subprocess.call(["taskkill", "/F", "/T", "/PID", str(proc.pid)])

root = tk.Tk()
root.title("터미널 관리")

tk.Button(root, text="터미널 실행하기", command=run_terminal, width=20).pack(pady=10)
tk.Button(root, text="터미널 종료하기", command=close_terminal, width=20).pack(pady=10)

root.mainloop()
