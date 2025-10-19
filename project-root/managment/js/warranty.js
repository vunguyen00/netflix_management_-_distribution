// warranty.js
const BASE_URL = 'http://127.0.0.1:10000'

export function setupWarrantyHandlers() {
  let warrantyData = {}; // lưu tạm logs để sắp xếp lại

  window.loadWarrantyHistory = async function() {
    try {
      const res = await fetch(`${BASE_URL}/warranty-logs`);
      const data = await res.json();

      // gom theo login_key
      const logsByUser = {};
      data.forEach(log => {
        const key = log.login_key;
        if (!logsByUser[key]) logsByUser[key] = { guest_name: log.guest_name || 'N/A', logs: [] };
        logsByUser[key].logs.push(log);
      });

      warrantyData = logsByUser; // lưu để tái sử dụng khi sắp xếp
      renderWarrantyTable();
    } catch (err) {
      console.error("Lỗi tải dữ liệu:", err);
      document.getElementById("warrantyHistoryTable").innerHTML =
        `<tr><td colspan="4">Không thể tải dữ liệu.</td></tr>`;
    }
  };

  function renderWarrantyTable() {
    const tbody = document.getElementById("warrantyHistoryTable");
    tbody.innerHTML = "";

    const sortMode = document.getElementById("warrantySortMode")?.value || "desc";

    const sortedEntries = Object.entries(warrantyData).sort((a, b) => {
      const countA = a[1].logs.length;
      const countB = b[1].logs.length;
      return sortMode === "asc" ? countA - countB : countB - countA;
    });

    for (const [key, val] of sortedEntries) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${val.guest_name}</td>
        <td>${key}</td>
        <td>${val.logs.length}</td>
        <td><button onclick='window.showWarrantyDetail(${JSON.stringify(val.logs).replace(/'/g, "\\'")})'>Xem chi tiết</button></td>
      `;
      tbody.appendChild(tr);
    }
  }

  window.sortWarrantyHistory = function() {
    renderWarrantyTable();
  };

  window.showWarrantyDetail = function(logs) {
    const detailDiv = document.getElementById("warrantyDetailContent");
    detailDiv.innerHTML = logs.map((log, i) => `
      <p><b>Lần ${i + 1}</b> - <i>${log.time || 'N/A'}</i>: 
        <span>${log.status}</span>
        ${log.error ? `<br><small style="color:red;">Lỗi: ${log.error}</small>` : ''}
      </p>
    `).join('');
    document.getElementById("warrantyDetailModal").style.display = "flex";
  };
}
