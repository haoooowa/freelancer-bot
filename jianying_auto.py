"""
剪映全自动配音 — 纯Win32 API版（无numpy依赖，不崩溃）
"""
import ctypes, ctypes.wintypes, time, sys, subprocess, os

os.environ['OPENBLAS_NUM_THREADS'] = '1'
user32 = ctypes.windll.user32

TEXT = sys.argv[1] if len(sys.argv) > 1 else "火影忍者，宇智波鼬，最被误解的英雄。"
JIANYING = r"C:\Users\123456\AppData\Local\JianyingPro\Apps\JianyingPro.exe"

def click(x, y):
    user32.SetCursorPos(x, y)
    time.sleep(0.05)
    user32.mouse_event(0x0002, 0, 0, 0, 0)
    time.sleep(0.05)
    user32.mouse_event(0x0004, 0, 0, 0, 0)
    time.sleep(0.3)

def key(k, up=False):
    code = {'enter':0x0D, 'tab':0x09, 'space':0x20, 'ctrl':0x11, 't':0x54, 'e':0x45, 'a':0x41, 'r':0x52}[k]
    flag = 2 if up else 0
    user32.keybd_event(code, 0, flag, 0)

def hotkey(k1, k2):
    key(k1); time.sleep(0.1)
    key(k2); time.sleep(0.1)
    key(k2, True); time.sleep(0.05)
    key(k1, True); time.sleep(0.3)

def find_window():
    h = user32.FindWindowW(None, '剪映专业版')
    if not h: return None
    r = ctypes.wintypes.RECT()
    user32.GetWindowRect(h, ctypes.byref(r))
    return h, r.left, r.top, r.right - r.left, r.bottom - r.top

# === PURE WINDOWS AUTOMATION ===

# Step 0: Open 剪映
win = find_window()
if not win:
    print("[0] Opening 剪映...")
    subprocess.Popen(JIANYING)
    time.sleep(12)
    win = find_window()
    if not win:
        print("Failed to open 剪映")
        sys.exit(1)

hwnd, wx, wy, ww, wh = win
user32.SetForegroundWindow(hwnd)
time.sleep(1)
print(f"剪映: {ww}x{wh} at ({wx},{wy})")

# Step 1: Enter editor - click center then press Enter
print("[1] Enter editor...")
click(wx + ww//2, wy + int(wh*0.55))
time.sleep(0.5)
key('enter'); time.sleep(0.2); key('enter', True)
time.sleep(5)

# Step 2: Ctrl+T to add text
print("[2] Ctrl+T...")
hotkey('ctrl', 't')
time.sleep(3)

# Step 3: Type text using SendInput (more reliable than keybd_event for typing)
print("[3] Typing...")
import ctypes.wintypes as w
SendInput = ctypes.windll.user32.SendInput
INPUT_KEYBOARD = 1
KEYEVENTF_UNICODE = 4
KEYEVENTF_KEYUP = 2

class KEYBDINPUT(ctypes.Structure):
    _fields_ = [('wVk', w.WORD), ('wScan', w.WORD), ('dwFlags', w.DWORD), ('time', w.DWORD), ('dwExtraInfo', ctypes.POINTER(ctypes.c_ulong))]
class INPUT(ctypes.Structure):
    _fields_ = [('type', w.DWORD), ('ki', KEYBDINPUT)]

for ch in TEXT:
    inp = INPUT(INPUT_KEYBOARD, KEYBDINPUT(0, ord(ch), KEYEVENTF_UNICODE, 0, None))
    SendInput(1, ctypes.byref(inp), ctypes.sizeof(INPUT))
    time.sleep(0.01)
    inp.ki.dwFlags |= KEYEVENTF_KEYUP
    SendInput(1, ctypes.byref(inp), ctypes.sizeof(INPUT))
    time.sleep(0.01)
time.sleep(2)
print(f"   Typed: {TEXT[:30]}...")

# Step 4: Click right panel for TTS
print("[4] Looking for TTS...")
for y_pct in [25, 30, 35, 40, 45, 50, 55, 60]:
    click(wx + int(ww*0.88), wy + int(wh*y_pct/100))
    time.sleep(0.3)

# Step 5: Wait for TTS generation
print("[5] Waiting for TTS...")
time.sleep(5)

# Step 6: Export (Ctrl+E)
print("[6] Export...")
hotkey('ctrl', 'e')
time.sleep(3)
click(wx + int(ww*0.75), wy + int(wh*0.85))
time.sleep(3)

print("Done!")
