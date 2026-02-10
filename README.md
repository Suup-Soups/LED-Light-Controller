# LED-Light-Controller

A GitHub Pages-ready **Web Bluetooth** LED controller app for ELKBLEDOM/Lotus Lantern style BLE strips.

## What this app does

- Connects to a BLE LED strip from Chrome/Edge on Windows.
- Lets you control:
  - On / Off
  - RGB color
  - Brightness
- Logs BLE writes and notifications for debugging.
- Uses a recommended Nordic UART service scan plus a fallback "scan all devices" mode when names/services are inconsistently advertised.

## Files

- `index.html` - UI layout
- `styles.css` - Styling
- `app.js` - Web Bluetooth logic and LED commands

## How to run it locally (quick test)

You can test from localhost:

```bash
python3 -m http.server 8000
```

Then open: `http://localhost:8000`

> Web Bluetooth works on localhost and HTTPS origins.

## Deploy to GitHub Pages (public website)

1. Create a GitHub repository (or use this one).
2. Push these files to the `main` branch.
3. In GitHub:
   - Go to **Settings** → **Pages**.
   - Under **Build and deployment**, set:
     - **Source:** Deploy from a branch
     - **Branch:** `main` and `/ (root)`
4. Save.
5. Wait about 1–5 minutes. Your site URL is usually:

   `https://<your-github-username>.github.io/<repo-name>/`

### Access from a guest Google account

A guest Google account does **not** matter for viewing a public GitHub Pages site.

- If repo/site is **public**, anyone with the URL can open it.
- On the guest account, open Chrome/Edge and visit the URL.
- Click **Connect (Recommended)** and select your ELKBLEDOM device.
- If no device appears, click **Connect (Fallback Scan)** and pick the strip manually.

You may need to do these once on that browser profile:

- Allow Bluetooth access when prompted.
- Ensure Windows Bluetooth is on.
- Ensure the LED strip is powered and advertising.

## If you still do not see the strip in the picker

- Confirm you are on Chrome/Edge for Windows.
- Confirm Bluetooth is enabled on Windows.
- Keep the strip powered on and close Lotus Lantern during tests.
- Try **Connect (Fallback Scan)**, then choose the device manually.

## If it doesn’t control your strip yet

BLE LED controllers often use slightly different command packets.

If needed, capture real commands from the vendor app (e.g. Lotus Lantern) using a BLE sniffer tool and update packet builders in `app.js`:

- `buildPowerPacket(...)`
- `buildColorPacket(...)`
- `buildBrightnessPacket(...)`

## GitHub basics (quick explainer)

- **Repository (repo):** Project folder on GitHub with code + history.
- **Commit:** Saved checkpoint of changes.
- **Branch:** Parallel line of work (e.g. `main`, feature branch).
- **Pull Request (PR):** Request to merge one branch into another after review.
- **Environment (dev environment):** Your local machine or cloud workspace where you edit and run code.
- **Push:** Upload local commits to GitHub.

### Typical workflow

1. Edit files locally.
2. `git add .`
3. `git commit -m "message"`
4. `git push origin <branch>`
5. Open PR on GitHub (if using a feature branch).

## Security / safety notes

- Keep device filters strict (service UUID + name prefix).
- Manually confirm the target device in the browser picker.
- Test with single commands first.
- Do not rely on BLE “clone advertiser” features for real control.
