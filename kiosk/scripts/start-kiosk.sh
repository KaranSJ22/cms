#!/usr/bin/env bash
# ============================================================
# CMS Kiosk - Chromium Launcher for Raspberry Pi 5
# Supports both standalone App Mode (multi-purpose desktop) and Fullscreen Kiosk Mode
# ============================================================

# Auto-detect graphical display environment when invoked via SSH or desktop
export DISPLAY="${DISPLAY:-:0}"
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"

if [ -z "$WAYLAND_DISPLAY" ]; then
    if [ -e "$XDG_RUNTIME_DIR/wayland-1" ]; then
        export WAYLAND_DISPLAY="wayland-1"
    elif [ -e "$XDG_RUNTIME_DIR/wayland-0" ]; then
        export WAYLAND_DISPLAY="wayland-0"
    fi
fi

# Parse launch mode: "app" (default, windowed/maximized) or "kiosk" (locked fullscreen)
MODE="app"
for arg in "$@"; do
    case "$arg" in
        --kiosk|--fullscreen|-f)
            MODE="kiosk"
            ;;
        --app|-a)
            MODE="app"
            ;;
    esac
done

# If in locked kiosk mode, disable screen blanking & DPMS
if [ "$MODE" = "kiosk" ]; then
    xset s off -dpms s noblank 2>/dev/null || true
    which wlopm >/dev/null 2>&1 && wlopm --on '*' 2>/dev/null || true
fi

# Wait until local edge agent HTTP service is healthy
echo "[INFO] Waiting for local Kiosk agent (http://127.0.0.1:5000/health)..."
until curl -s http://127.0.0.1:5000/health > /dev/null; do
    sleep 1
done
echo "[OK] Kiosk agent is ready. Launching Chromium in [$MODE] mode..."

# Resolve available Chromium executable
BROWSER_BIN="chromium-browser"
if ! command -v chromium-browser &> /dev/null && command -v chromium &> /dev/null; then
    BROWSER_BIN="chromium"
fi

# Kill any OS on-screen keyboard daemon that may obscure 7-inch touch UI
killall wvkbd-mobintl wvkbd matchbox-keyboard onboard 2>/dev/null || true

# Mode-specific parameters
if [ "$MODE" = "kiosk" ]; then
    exec $BROWSER_BIN \
        --kiosk \
        --ozone-platform-hint=auto \
        --user-data-dir="/tmp/chromium-kiosk-profile" \
        --noerrdialogs \
        --disable-infobars \
        --disable-features=Translate,OptimizationHints,MediaRouter,VirtualKeyboard \
        --disable-virtual-keyboard \
        --blink-settings=virtualKeyboardEnabled=false \
        --disable-component-update \
        --disable-session-crashed-bubble \
        --password-store=basic \
        --no-first-run \
        --touch-events=enabled \
        --disable-pinch \
        --overscroll-history-navigation=0 \
        --check-for-update-interval=31536000 \
        http://127.0.0.1:5000
else
    # App Mode: Dedicated clean window, taskbar/window controls available, Alt+Tab supported
    exec $BROWSER_BIN \
        --app=http://127.0.0.1:5000 \
        --start-maximized \
        --ozone-platform-hint=auto \
        --user-data-dir="/tmp/chromium-app-profile" \
        --noerrdialogs \
        --disable-infobars \
        --disable-features=Translate,OptimizationHints,MediaRouter,VirtualKeyboard \
        --disable-virtual-keyboard \
        --blink-settings=virtualKeyboardEnabled=false \
        --disable-component-update \
        --disable-session-crashed-bubble \
        --password-store=basic \
        --no-first-run \
        --touch-events=enabled \
        --check-for-update-interval=31536000
fi
