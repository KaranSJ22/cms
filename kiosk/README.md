# Raspberry Pi kiosk launcher

The local Node agent runs as a background `systemd` service. The desktop icon opens its full-screen touchscreen interface in Chromium.

After placing this project at `/home/canteenmitra/Project`, install and enable the agent service once:

```bash
sudo cp /home/canteenmitra/Project/kiosk/systemd/cms-kiosk.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now cms-kiosk.service
chmod +x /home/canteenmitra/Project/kiosk/scripts/start-kiosk.sh
cp /home/canteenmitra/Project/kiosk/desktop/cms-kiosk.desktop ~/Desktop/
```

If Raspberry Pi OS asks, choose **Allow Launching** for the desktop icon. Tap **CMS Kiosk** to open the UI; the agent starts automatically on boot and Chromium waits until it is healthy.
