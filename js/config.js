// Reads the settings from /config.js (loaded as a normal script before the app).
export const CONFIG = Object.assign({ API_URL: '', APP_NAME: 'Wi-Fi Pipeline' }, window.WIFI_CONFIG || {});
