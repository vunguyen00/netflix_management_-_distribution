import { sortAccountsCombined } from './sort.js';

let allAccounts = {};
let allUsers = {};
let sortMode = 'days';      // 'days' or 'last_used'
let sortAsc = true;         // true: ascending, false: descending

const BASE_URL = 'http://127.0.0.1:10000';

// Định nghĩa triggerNotification nếu chưa có
function triggerNotification(message) {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    new Notification(message);
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then(permission => {
      if (permission === 'granted') new Notification(message);
    });
  }
}

function fetchData() {
  fetch(`${BASE_URL}/get-data`)
    .then(r => r.ok ? r.json() : Promise.reject(`Status ${r.status}`))
    .then(data => {
      allAccounts = data.accounts || {};
      allUsers = data.users || {};
      renderAccounts(document.getElementById('searchAccount')?.value || '');
      const offlineCount = Object.values(allAccounts)
        .filter(acc => acc.status?.toLowerCase() === 'offline').length;
      if (offlineCount < 15) {
        triggerNotification(`⚠️ Chỉ còn ${offlineCount} tài khoản offline!`);
      }
    })
    .catch(e => {
      console.error('❌ Fetch /get-data error:', e);
      const tbody = document.getElementById('accountTable');
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="11" style="color:red;">Lỗi khi tải dữ liệu từ server (${e})</td></tr>`;
      }
    });
}
function renderAccounts(filter = '') {
  const sel = document.querySelector('input[name="filterUser"]:checked')?.value || 'all';
  const tbody = document.getElementById('accountTable');
  if (!tbody) return;
  tbody.innerHTML = '';

  // 1. Chuẩn bị entries gốc
  let entries = Object.entries(allAccounts);

  // 2. Thống kê trạng thái
  let countOnline = 0, countOffline = 0, countChanged = 0, countForeign = 0, countTv = 0, countTvOn = 0;
  entries.forEach(([, acc]) => {
    const status = (acc.status || '').toLowerCase();
    if (status === 'online') countOnline++;
    else if (status === 'offline') countOffline++;
    else if (status === 'changed' || status === 'transferred') countChanged++;
    else if (status === 'foreign') countForeign++;
    else if(status === 'TV') countTv++;
    else if(status === 'TV on') countTvOn++;
  });
  const statsEl = document.getElementById('accountStats');
  if (statsEl) {
    statsEl.innerHTML = `
      Online: <span style="color:green">${countOnline}</span> | 
      Offline: <span style="color:gray">${countOffline}</span> | 
      Changed: <span style="color:orange">${countChanged}</span> | 
      Foreign: <span style="color:blue">${countForeign}</span> |
      TV: <span style="color:blue">${countTv}</span> |
      TV on: <span style="color:blue">${countTvOn}</span> |
    `;
  }

  // 3. Sắp xếp theo chế độ
  if (sortMode === 'days') {
    entries.sort(([, a], [, b]) => {
      const daysA = calcDaysLeft(a.expire_date);
      const daysB = calcDaysLeft(b.expire_date);
      return sortAsc ? daysA - daysB : daysB - daysA;
    });
  }
  else if (sortMode === 'last_used') {
    entries.sort(([, a], [, b]) => {
      const tA = a.last_used_at ? new Date(a.last_used_at).getTime() : 0;
      const tB = b.last_used_at ? new Date(b.last_used_at).getTime() : 0;
      return sortAsc ? tA - tB : tB - tA;
    });
  }
  // else sortMode === 'default' → không làm gì (giữ nguyên entries)

  // 4. Render từng dòng
  entries.forEach(([id, acc]) => {
    const accStatus = (acc.status || '-').toLowerCase();
    // lọc theo radio trạng thái
    if (sel !== 'all') {
      if (sel === 'offline') {
        if (accStatus !== 'offline' && accStatus !== '-') return;
      } else if (sel === 'no watch') {
        if (accStatus !== 'no watch') return;
      } else if (sel === 'changed') {
        if (accStatus !== 'changed' && accStatus !== 'transferred') return;
      } else {
        if (accStatus !== sel) return;
      }
    }
    // lọc theo search text
    const linkEntry = Object.entries(allUsers).find(([, u]) => u.account_id === id) || [];
    const [userKey, user] = linkEntry;
    const guest = user?.guest_name || '-';
    const hay = [acc.username, guest, acc.login_key].join(' ').toLowerCase();
    if (filter && !hay.includes(filter.toLowerCase())) return;

    // tính days left (giống như cũ)
    let daysLeft = '-';
    if (acc.expire_date) {
      const [mm, dd, yy] = acc.expire_date.split('/');
      const yyyy = yy.length === 2 ? `20${yy}` : yy;
      const dt = new Date(`${yyyy}-${mm}-${dd}`);
      if (!isNaN(dt)) {
        const today = new Date(); today.setHours(0,0,0,0);
        daysLeft = Math.max(0, Math.ceil((dt - today) / (1000 * 60 * 60 * 24)));
      }
    }

    // rút ngắn cookies
    const shortC = acc.cookies ? acc.cookies.slice(0,10) + '…' : '-';
    const escC = (acc.cookies || '')
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/"/g, '&quot;');

    // build thẻ <tr>
    const tr = document.createElement('tr');
    tr.setAttribute('data-account-id', id);
    tr.innerHTML = `
      <td>${acc.username}</td>
      <td>${acc.password}</td>
      <td>
        ${shortC}
        ${acc.cookies ? `<button class="view-cookie-btn" data-cookies="${escC}">Xem</button>` : ''}
      </td>
      <td>${guest}</td>
      <td>${acc.login_key || '-'}</td>
      <td>${acc.expire_date || '-'}</td>
      <td>${daysLeft}</td>
      <td>${acc.last_used_at || '-'}</td>
      <td>${acc.status || '-'}</td>
      <td>
        <div class="dropdown">
          <button class="action-toggle-btn">Hành động ▼</button>
          <div class="dropdown-menu" style="display: none;">
            <button class="clear-btn" data-id="${id}">Xóa liên kết</button>
            <button class="delete-btn" data-id="${id}">Xóa tài khoản</button>
            ${acc.status !== 'offline' ? `<button class="switch-btn" data-id="${id}">Chuyển tài khoản</button>` : ''}
            ${user ? `<button class="edit-btn" data-account="${id}" data-user="${userKey}">Sửa (status, in4 khách)</button>` : ''}
          </div>
        </div>
      </td>
    `;
    tbody.appendChild(tr);

    // bind events (giữ nguyên)
    tr.querySelector('.action-toggle-btn')?.addEventListener('click', e => {
      e.stopPropagation();
      const menu = e.target.nextElementSibling;
      menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
    });
    tr.querySelector('.clear-btn')?.addEventListener('click', () => clearAccount(id));
    tr.querySelector('.delete-btn')?.addEventListener('click', () => deleteAccount(id));
    tr.querySelector('.switch-btn')?.addEventListener('click', () => openSwitchForm(id));
    tr.querySelector('.edit-btn')?.addEventListener('click', () => openEditModal({
      id,
      guest_name: user?.guest_name || '',
      expire_date: acc.expire_date || '',
      status: acc.status || 'offline'
    }));
  });

  // đóng dropdown khi click ngoài
  document.addEventListener('click', () => {
    document.querySelectorAll('.dropdown-menu').forEach(menu => menu.style.display = 'none');
  });
}

// helper tính ngày còn lại
function calcDaysLeft(expireDateStr) {
  if (!expireDateStr) return Infinity;
  const [mm, dd, yy] = expireDateStr.split('/');
  const yyyy = yy.length === 2 ? `20${yy}` : yy;
  const dt = new Date(`${yyyy}-${mm}-${dd}`);
  if (isNaN(dt)) return Infinity;
  const today = new Date(); today.setHours(0,0,0,0);
  return Math.max(0, Math.ceil((dt - today) / (1000*60*60*24)));
}

// Expose renderAccounts globally if needed
window.renderAccounts = renderAccounts;

// Clear link
function clearAccount(id) {
  if (!confirm('Xóa liên kết người dùng?')) return;
  fetch(`${BASE_URL}/clear-account/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' } })
    .then(r => r.ok ? r.json() : Promise.reject(`Status ${r.status}`))
    .then(j => j.success ? fetchData() : alert('Lỗi: ' + j.message))
    .catch(e => alert('Lỗi kết nối: ' + e));
}

// Delete account
function deleteAccount(id) {
  if (!confirm('Xóa tài khoản vĩnh viễn?')) return;
  fetch(`${BASE_URL}/delete-account/${id}`, { method: 'DELETE' })
    .then(r => r.ok ? r.json() : Promise.reject(`Status ${r.status}`))
    .then(j => j.success ? fetchData() : alert('Lỗi: ' + j.message))
    .catch(e => alert('Lỗi kết nối: ' + e));
}
function openSwitchForm(id) {
  const acc = allAccounts[id];
  if (!acc) {
    alert("Không tìm thấy tài khoản.");
    return;
  }

  const status = (acc.status || '').toLowerCase();
  const switchTypeSelect = document.getElementById('switchType');

  // Tự động chọn loại tài khoản phù hợp
  if (status === 'tv on') {
    switchTypeSelect.value = 'tv';
  } else if (status === 'foreign') {
    switchTypeSelect.value = 'foreign';
  } else {
    switchTypeSelect.value = '';
  }

  // Gán ID và hiển thị modal
  document.getElementById('switchAccountId').value = id;
  document.getElementById('switchAccountModal').style.display = 'block';
}

function closeSwitchForm() {
  document.getElementById('switchAccountModal').style.display = 'none';
}

function submitSwitchAccount() {
  const id = document.getElementById('switchAccountId').value;
  const type = document.getElementById('switchType').value;
  const oldStatus = document.getElementById('switchOldStatus').value;

  if (!['', 'tv', 'foreign'].includes(type)) {
    alert("Loại tài khoản không hợp lệ.");
    return;
  }

  if (!['offline', 'dead'].includes(oldStatus)) {
    alert("Trạng thái không hợp lệ.");
    return;
  }

  if (!confirm("Bạn có chắc chắn muốn chuyển tài khoản này không?")) return;

  fetch(`${BASE_URL}/switch-account/${id}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, old_status: oldStatus })
  })
    .then(r => r.ok ? r.json() : Promise.reject(`Status ${r.status}`))
    .then(j => {
      if (j.success) {
        alert("✅ Đã chuyển tài khoản thành công.");
        closeSwitchForm();
        fetchData();
      } else {
        alert("❌ Lỗi khi chuyển: " + j.message);
      }
    })
    .catch(e => {
      console.error("❌ Switch error:", e);
      alert("Lỗi kết nối server: " + e);
    });
}
// Initialization
document.addEventListener('DOMContentLoaded', () => {
  // 🔔 Xin quyền thông báo nếu chưa có
  if ('Notification' in window && Notification.permission !== 'granted') {
    Notification.requestPermission();
  }

  fetchData(); // Gọi lần đầu khi vào trang

  // 🔁 Gọi lại mỗi 15 phút
  setInterval(fetchData, 15 * 60 * 1000);

  // Search input
  document.getElementById('searchAccount')?.addEventListener('input', e =>
    renderAccounts(e.target.value)
  );

  // Filter radios
  document.querySelectorAll('input[name="filterUser"]').forEach(el =>
    el.addEventListener('change', () => renderAccounts(
      document.getElementById('searchAccount')?.value || ''
    ))
  );

  // Sort mode selector
  document.getElementById('sortModeSelector')?.addEventListener('change', e => {
    sortMode = e.target.value;
    renderAccounts(document.getElementById('searchAccount')?.value || '');
  });

  // Sort direction selector
  document.getElementById('sortDirectionSelector')?.addEventListener('change', e => {
    sortAsc = (e.target.value === 'asc');
    renderAccounts(document.getElementById('searchAccount')?.value || '');
  });
});

  document.addEventListener('DOMContentLoaded', () => {
    fetchData();
    // … các listener search/filter/sort ở đây …

    // === Thêm lại form gán tài khoản ===
  const assignSection = document.getElementById('assignForm');
  const assignBtn = document.getElementById('assignBtn');

  if (assignSection && assignBtn) {
    assignBtn.addEventListener('click', async e => {
      e.preventDefault();

      const nameInput = document.getElementById("guestName");
      const dateInput = document.getElementById("expireDate");
      const assignStatus = document.getElementById("assignStatus");

      if (!assignStatus) {
        console.warn("❗ Không tìm thấy phần tử #assignStatus.");
        return;
      }

      assignStatus.textContent = '';
      const guestName = nameInput.value.trim();
      const expireDate = dateInput.value;

      if (!guestName || !expireDate) {
        assignStatus.textContent = 'Vui lòng nhập đầy đủ thông tin.';
        assignStatus.style.color = 'red';
        return;
      }

      const isTV = document.getElementById("isTVAssign")?.checked;
      const isForeign = document.getElementById("isForeignAssign")?.checked;

      const payload = {
        guest_name: guestName,
        expire_date: expireDate,
        is_tv: isTV,
        is_foreign: isForeign
      };

      if (isForeign) {
        const manualKey = prompt("Nhập login_key thủ công cho người dùng nước ngoài:");
        if (!manualKey) {
          alert("Bạn phải nhập login_key.");
          return;
        }
        payload.login_key = manualKey;
      }

      assignBtn.disabled = true;
      assignBtn.textContent = "Đang thêm...";

      try {
        const response = await fetch(`${BASE_URL}/admin-assign-account`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        const result = await response.json();

        if (!result.success) {
          throw new Error(result.message || "Lỗi không xác định.");
        }

        let message = "✅ Gán người dùng thành công!";
        if (result.login_key) {
          message += `\n🔑 Login key: ${result.login_key}`;
          try {
            await navigator.clipboard.writeText(result.login_key);
            message += "\n📋 (Đã sao chép vào clipboard)";
          } catch (e) {
            console.warn("Không thể sao chép login_key vào clipboard:", e);
          }
        }

        assignStatus.textContent = message;
        assignStatus.style.color = "green";

        nameInput.value = "";
        dateInput.value = "";
        document.getElementById("isTVAssign").checked = false;
        document.getElementById("isForeignAssign").checked = false;

        setTimeout(() => {
          assignStatus.textContent = "";
        }, 10000);
      } catch (error) {
        assignStatus.textContent = "❌ " + (error.message || "Lỗi xảy ra khi gán!");
        assignStatus.style.color = "red";
      } finally {
        assignBtn.disabled = false;
        assignBtn.textContent = "Gán người dùng";
      }
    });
  }


  // === Thêm lại form upload CSV ===
  document.getElementById("csvForm")?.addEventListener("submit", async e => {
    e.preventDefault();
    // 1) Lấy existing usernames
    let existing = {};
    try {
      const resp = await fetch(`${BASE_URL}/get-data`);
      const json = await resp.json();
      existing = json.accounts || {};
    } catch (err) {
      alert("Không lấy được danh sách hiện tại, thử lại sau.");
      return;
    }
    const existingUsernames = new Set(
      Object.values(existing).map(acc => acc.username?.toLowerCase())
    );

    const file = document.getElementById("csvFile").files[0];
    const isTV = document.getElementById("isTVAccount")?.checked;
    const isForeign = document.getElementById("isForeignAccount")?.checked;
    if (!file) return alert("Vui lòng chọn file.");
    const reader = new FileReader();
    reader.onload = async evt => {
      const data = new Uint8Array(evt.target.result);
      const wb = XLSX.read(data, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      let rows = XLSX.utils.sheet_to_json(ws, { defval: "" })
        .map(r => ({
          username: r.username?.toString().trim(),
          password: r.password?.toString().trim(),
          cookies: r.cookies?.toString().trim()
        }));
      const first = rows[0] || {};
      const missing = ["username","password","cookies"].filter(k => !first[k]);
      if (missing.length) {
        return alert("Thiếu cột: " + missing.join(", "));
      }
      const statusEl = document.getElementById("uploadStatus");
      statusEl.innerHTML = "🔄 Đang upload…<br>";
      for (let i = 0; i < rows.length; i++) {
        const { username, password, cookies } = rows[i];
        if (!username || !password || !cookies) {
          statusEl.innerHTML += `⚠️ Dòng ${i+1} thiếu dữ liệu, bỏ qua.<br>`;
          continue;
        }
        if (existingUsernames.has(username.toLowerCase())) {
          statusEl.innerHTML += `⚠️ ${username} đã tồn tại, bỏ qua.<br>`;
          continue;
        }
        try {
            const bodyData = { username, password, cookies };

            if (isForeign) {
              bodyData.status = 'foreign';
            } else if (isTV) {
              bodyData.status = 'TV';
            } else {
              bodyData.status = 'offline';
            }


            const res = await fetch(`${BASE_URL}/upload-account`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(bodyData)
            });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const j = await res.json();
          statusEl.innerHTML += `✅ Dòng ${i+1}: ${j.account_id}<br>`;
        } catch (err) {
          statusEl.innerHTML += `❌ Dòng ${i+1}: ${err.message}<br>`;
        }
      }
      statusEl.innerHTML += "<br>🎉 Hoàn tất!";
    };
    reader.readAsArrayBuffer(file);
  });
});

function switchAccount(id) {
  const type = prompt("Chuyển sang loại tài khoản nào? (TV / foreign / để trống nếu thường)", "").trim().toLowerCase();
  if (!['tv', 'foreign', ''].includes(type)) {
    alert("Loại tài khoản không hợp lệ. Nhập 'TV', 'foreign' hoặc để trống.");
    return;
  }

  const oldStatusInput = prompt("Trạng thái tài khoản cũ sau khi chuyển? (gõ 'dead' nếu cần, để trống = offline)").trim().toLowerCase();
  const oldStatus = (oldStatusInput === 'dead') ? 'dead' : 'offline';

  if (!confirm("Bạn có chắc chắn muốn chuyển tài khoản này không?")) return;

  fetch(`${BASE_URL}/switch-account/${id}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, old_status: oldStatus })
  })
    .then(r => r.ok ? r.json() : Promise.reject(`Status ${r.status}`))
    .then(j => {
      if (j.success) {
        alert("✅ Đã chuyển tài khoản thành công.");
        fetchData();
      } else {
        alert("❌ Lỗi khi chuyển: " + j.message);
      }
    })
    .catch(e => {
      console.error("❌ Switch error:", e);
      alert("Lỗi kết nối server: " + e);
    });
}

// 👇 Gắn vào global scope để gọi từ HTML
window.openSwitchForm = openSwitchForm;
window.closeSwitchForm = closeSwitchForm;
window.submitSwitchAccount = submitSwitchAccount;
