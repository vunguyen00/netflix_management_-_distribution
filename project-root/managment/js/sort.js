const BASE_URL = 'https://dailywithminh.com/api'
const STATUS_PRIORITY = {
    "online": 3,
    "tv on": 2,
    "foreign": 1
  };
  
  // Hàm chính: sắp xếp theo status + ngày còn lại (nếu online)
  export function sortAccountsCombined(accounts, daysAscending = false) {
    const sorted = Object.entries(accounts).sort(([, a], [, b]) => {
      const priA = STATUS_PRIORITY[(a.status || '').toLowerCase()] || 0;
      const priB = STATUS_PRIORITY[(b.status || '').toLowerCase()] || 0;
  
      if (priA !== priB) {
        // Sắp theo status giảm dần (online ưu tiên hơn)
        return priB - priA;
      }
  
      // Nếu cùng status = "online", sắp theo số ngày còn lại
      if ((a.status || '').toLowerCase() === 'online' &&
          (b.status || '').toLowerCase() === 'online') {
        const daysA = calcDuration(a.register_date, a.expire_date);
        const daysB = calcDuration(b.register_date, b.expire_date);
        return daysAscending ? daysA - daysB : daysB - daysA;
      }
  
      return 0;
    });
  
    return Object.fromEntries(sorted);
  }
  
  function calcDuration(start, end) {
    const s = toDate(start);
    const e = toDate(end);
    if (!s || !e) return 0;
    return Math.max(0, Math.ceil((e - s) / (1000 * 60 * 60 * 24)));
  }
  
  function toDate(dateStr) {
    if (!dateStr) return null;
    const [mm, dd, yy] = dateStr.split('/');
    const yyyy = yy?.length === 2 ? `20${yy}` : yy;
    const d = new Date(`${yyyy}-${mm}-${dd}`);
    return isNaN(d) ? null : d;
  }
  async function deleteDeadAndCantWatchAccounts() {
    if (confirm('Bạn có chắc chắn muốn xóa tất cả tài khoản có trạng thái "dead" và "can\'t watch"?')) {
      try {
        const rows = Array.from(document.querySelectorAll('#accountTable tr'));
        const accountsToDelete = [];  
  
        rows.forEach(row => {
          const cells = row.querySelectorAll('td'); 
          if (!cells.length) return;
  
          const status = cells[8].innerText.trim().toLowerCase();
          if (status === 'dead' || status === 'changed' || status === '-' || status === 'no watch') {
            const accountId = row.getAttribute('data-account-id'); 
            if (accountId) accountsToDelete.push(accountId);
          }
        });
  
        if (accountsToDelete.length === 0) {
          alert("Không có tài khoản có trạng thái 'dead' hoặc 'changed' để xóa.");
          return;
        }
  
        const res = await fetch(`${BASE_URL}/delete-account`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: accountsToDelete })  // 👈 Sửa chỗ này từ accountIds → ids
        });
  
        if (res.ok) { 
          alert("✅ Đã xóa tất cả tài khoản có trạng thái 'dead' và 'can't watch'.");
          renderAccounts(); // Cập nhật bảng
        } else {
          alert("❌ Có lỗi xảy ra khi xóa tài khoản.");
        }
      } catch (error) {
        console.error('Error deleting accounts:', error);
        alert("❌ Lỗi khi xóa tài khoản.");
      }
    }
  }
window.deleteDeadAndCantWatchAccounts = deleteDeadAndCantWatchAccounts;
