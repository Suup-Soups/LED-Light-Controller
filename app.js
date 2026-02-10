const UUIDS = {
  uartService: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  uartRx: '6e400002-b5a3-f393-e0a9-e50e24dcca9e',
  uartTx: '6e400003-b5a3-f393-e0a9-e50e24dcca9e'
};

const state = {
  device: null,
  server: null,
  service: null,
  rxCharacteristic: null,
  txCharacteristic: null,
  connected: false,
  r: 255,
  g: 0,
  b: 0,
  brightness: 100
};

const el = {
  connectBtn: document.getElementById('connectBtn'),
  connectAnyBtn: document.getElementById('connectAnyBtn'),
  disconnectBtn: document.getElementById('disconnectBtn'),
  powerOnBtn: document.getElementById('powerOnBtn'),
  powerOffBtn: document.getElementById('powerOffBtn'),
  colorPicker: document.getElementById('colorPicker'),
  redSlider: document.getElementById('redSlider'),
  greenSlider: document.getElementById('greenSlider'),
  blueSlider: document.getElementById('blueSlider'),
  brightnessSlider: document.getElementById('brightnessSlider'),
  brightnessValue: document.getElementById('brightnessValue'),
  status: document.getElementById('status'),
  compatibilityHint: document.getElementById('compatibilityHint'),
  log: document.getElementById('log'),
  clearLogBtn: document.getElementById('clearLogBtn')
};

function log(msg) {
  const ts = new Date().toLocaleTimeString();
  el.log.textContent += `[${ts}] ${msg}\n`;
  el.log.scrollTop = el.log.scrollHeight;
}

function setControlsEnabled(enabled) {
  [
    el.disconnectBtn,
    el.powerOnBtn,
    el.powerOffBtn,
    el.colorPicker,
    el.redSlider,
    el.greenSlider,
    el.blueSlider,
    el.brightnessSlider
  ].forEach((control) => {
    control.disabled = !enabled;
  });

  el.connectBtn.disabled = enabled;
  el.connectAnyBtn.disabled = enabled;
}

function setStatus(text) {
  el.status.textContent = `Status: ${text}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function buildColorPacket(r, g, b) {
  return new Uint8Array([0x56, r, g, b, 0x00, 0xf0, 0xaa]);
}

function buildPowerPacket(on) {
  return new Uint8Array([0xcc, on ? 0x23 : 0x24, 0x33]);
}

function buildBrightnessPacket(level) {
  const ratio = clamp(level, 1, 100) / 100;
  const scaledR = clamp(Math.round(state.r * ratio), 0, 255);
  const scaledG = clamp(Math.round(state.g * ratio), 0, 255);
  const scaledB = clamp(Math.round(state.b * ratio), 0, 255);
  return buildColorPacket(scaledR, scaledG, scaledB);
}

async function send(packet, description) {
  if (!state.rxCharacteristic) {
    throw new Error('Not connected to writable BLE characteristic.');
  }

  await state.rxCharacteristic.writeValue(packet);
  log(`Sent ${description}: [${Array.from(packet).map((b) => b.toString(16).padStart(2, '0')).join(' ')}]`);
}

function updateCompatibilityHint() {
  if (!navigator.bluetooth) {
    el.compatibilityHint.innerHTML =
      'Web Bluetooth not detected. Use <strong>Chrome/Edge on Windows</strong>, and open via <strong>HTTPS</strong> (GitHub Pages).';
    return;
  }

  el.compatibilityHint.innerHTML =
    'Tip: Click connect, then select your confirmed <strong>ELKBLEDOM</strong> device in the browser popup.';
}

async function requestDevice({ fallback }) {
  if (fallback) {
    log('Using fallback scan (acceptAllDevices).');
    return navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [UUIDS.uartService]
    });
  }

  log('Using recommended scan (Nordic UART service filter).');
  return navigator.bluetooth.requestDevice({
    filters: [{ services: [UUIDS.uartService] }],
    optionalServices: [UUIDS.uartService]
  });
}

async function connect({ fallback = false } = {}) {
  if (!navigator.bluetooth) {
    alert('Web Bluetooth is not available. Use Chrome/Edge on Windows over HTTPS.');
    return;
  }

  try {
    setStatus('Opening device picker...');
    state.device = await requestDevice({ fallback });

    state.device.addEventListener('gattserverdisconnected', onDisconnected);

    setStatus('Connecting...');
    state.server = await state.device.gatt.connect();
    state.service = await state.server.getPrimaryService(UUIDS.uartService);
    state.rxCharacteristic = await state.service.getCharacteristic(UUIDS.uartRx);

    try {
      state.txCharacteristic = await state.service.getCharacteristic(UUIDS.uartTx);
      await state.txCharacteristic.startNotifications();
      state.txCharacteristic.addEventListener('characteristicvaluechanged', onNotify);
      log('Notifications enabled on UART TX characteristic.');
    } catch {
      log('TX/notify characteristic unavailable. Continuing write-only mode.');
    }

    state.connected = true;
    setControlsEnabled(true);
    setStatus(`Connected to ${state.device.name || 'Unknown device'}`);
    log(`Connected to device: ${state.device.name || '(unnamed)'} (${state.device.id})`);

    await applyColorFromUI();
  } catch (err) {
    console.error(err);
    setStatus('Disconnected');
    log(`Connection error: ${err.message}`);
    if (String(err.message || '').includes('No devices found')) {
      log('No devices found in picker. Try the fallback scan button.');
    }
    state.connected = false;
    setControlsEnabled(false);
  }
}

function onNotify(event) {
  const value = event.target.value;
  const bytes = [];
  for (let i = 0; i < value.byteLength; i += 1) bytes.push(value.getUint8(i));
  log(`Received notification: [${bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ')}]`);
}

function onDisconnected() {
  log('Device disconnected.');
  state.connected = false;
  setControlsEnabled(false);
  setStatus('Disconnected');
}

async function disconnect() {
  if (state.device?.gatt?.connected) {
    state.device.gatt.disconnect();
  }
  onDisconnected();
}

function hexToRgb(hex) {
  const normalized = hex.replace('#', '');
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16)
  };
}

function rgbToHex(r, g, b) {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

async function applyColorFromUI() {
  state.r = Number(el.redSlider.value);
  state.g = Number(el.greenSlider.value);
  state.b = Number(el.blueSlider.value);

  el.colorPicker.value = rgbToHex(state.r, state.g, state.b);

  const packet = buildBrightnessPacket(state.brightness);
  await send(packet, `color R${state.r} G${state.g} B${state.b} @${state.brightness}%`);
}

function syncRgbSliders() {
  el.redSlider.value = String(state.r);
  el.greenSlider.value = String(state.g);
  el.blueSlider.value = String(state.b);
}

el.connectBtn.addEventListener('click', () => connect({ fallback: false }));
el.connectAnyBtn.addEventListener('click', () => connect({ fallback: true }));
el.disconnectBtn.addEventListener('click', disconnect);

el.powerOnBtn.addEventListener('click', async () => {
  try {
    await send(buildPowerPacket(true), 'power on');
  } catch (err) {
    log(`Power on failed: ${err.message}`);
  }
});

el.powerOffBtn.addEventListener('click', async () => {
  try {
    await send(buildPowerPacket(false), 'power off');
  } catch (err) {
    log(`Power off failed: ${err.message}`);
  }
});

el.colorPicker.addEventListener('input', async (event) => {
  const { r, g, b } = hexToRgb(event.target.value);
  state.r = r;
  state.g = g;
  state.b = b;
  syncRgbSliders();

  try {
    await applyColorFromUI();
  } catch (err) {
    log(`Color update failed: ${err.message}`);
  }
});

[el.redSlider, el.greenSlider, el.blueSlider].forEach((slider) => {
  slider.addEventListener('input', async () => {
    try {
      await applyColorFromUI();
    } catch (err) {
      log(`RGB slider update failed: ${err.message}`);
    }
  });
});

el.brightnessSlider.addEventListener('input', async (event) => {
  state.brightness = Number(event.target.value);
  el.brightnessValue.textContent = `${state.brightness}%`;

  try {
    await applyColorFromUI();
  } catch (err) {
    log(`Brightness update failed: ${err.message}`);
  }
});

el.clearLogBtn.addEventListener('click', () => {
  el.log.textContent = '';
});

setControlsEnabled(false);
updateCompatibilityHint();
log('Ready. Use Connect (Recommended). If no device appears, use Connect (Fallback Scan).');
