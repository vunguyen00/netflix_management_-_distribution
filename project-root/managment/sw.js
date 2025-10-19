// static/sw.js

self.addEventListener('push', event => {
    const msg = event.data ? event.data.text() : 'Bạn có thông báo mới';
    event.waitUntil(
      self.registration.showNotification('Netflix Admin', {
        body: msg,
        icon: '/icon.png',      // (tuỳ chọn) đường dẫn tới icon
        badge: '/badge-icon.png' // (tuỳ chọn) badge icon
      })
    );
  });
  
  // (Tuỳ chọn) xử lý click vào notification
  self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(
      clients.openWindow('/')  // mở lại trang chính khi click
    );
  });
  