// management/js/push.js

const API_BASE = 'https://dailywithminh.com/api';  // <-- backend của bạn

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - base64String.length % 4) % 4);
  const base64    = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData   = atob(base64);
  return new Uint8Array([...rawData].map(c => c.charCodeAt(0)));
}

async function registerPush() {
  // 1) Lấy publicKey từ backend
  const res = await fetch(`${API_BASE}/management/vapid-public-key`);
  const { publicKey } = await res.json();

  // 2) Xin quyền Notificatio
  if (Notification.permission !== 'granted') {
    await Notification.requestPermission();
  }

  // 3) Đăng ký Service Worker
  const registration = await navigator.serviceWorker.register(
    './sw.js',
    { scope: '/management/' }
  );

  // 4) Subscribe Push
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey)
  });

  // 5) Gửi subscription về backend
  await fetch(`${API_BASE}/management/subscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(subscription)
  });

  console.log('✅ Push subscription registered under /management/');
}

document.addEventListener('DOMContentLoaded', () => {
  if ('serviceWorker' in navigator && 'PushManager' in window) {
    registerPush().catch(err => console.error('Push registration failed:', err));
  } else {
    console.warn('Push notifications not supported');
  }
});
