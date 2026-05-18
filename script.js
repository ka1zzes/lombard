// ПОЛЬЗОВАТЕЛИ
const users = [
    { username: 'admin', password: 'admin123', role: 'admin', name: 'Администратор' },
    { username: 'cashier', password: 'cashier2024', role: 'cashier', name: 'Кассир' }
];

let currentUser = null;
let loans = JSON.parse(localStorage.getItem('imperial_loans') || '[]');
let saleItems = JSON.parse(localStorage.getItem('imperial_sale') || '[]');
let operationsLog = JSON.parse(localStorage.getItem('imperial_log') || '[]');

const categoryNames = { gold: '💎 Золото', electronics: '📱 Электроника', tools: '🔧 Инструмент', watches: '⌚ Часы' };
const categoryIcons = { gold: '💎', electronics: '📱', tools: '🔧', watches: '⌚' };

let charts = {};
let currentGoodsFilter = 'all';
let currentGoodsSearch = '';

// ========== АВТОРИЗАЦИЯ ==========
function checkAuth() {
    const saved = sessionStorage.getItem('imperialUser');
    if (saved) {
        currentUser = JSON.parse(saved);
        showMainContent();
        return true;
    }
    return false;
}

function authenticate() {
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    const user = users.find(u => u.username === username && u.password === password);
    if (user) {
        currentUser = user;
        sessionStorage.setItem('imperialUser', JSON.stringify(user));
        showMainContent();
        addLog(`Вход в систему: ${user.name} (${user.role})`);
    } else {
        alert('Неверный логин или пароль!');
    }
}

function showMainContent() {
    document.getElementById('authModal').style.display = 'none';
    document.getElementById('mainContent').style.display = 'block';
    document.getElementById('currentUser').innerHTML = `💎 ${currentUser.name}`;
    
    if (currentUser.role !== 'admin' && currentUser.role !== 'cashier') {
        const block = document.getElementById('adminOnlyAdd');
        if (block) block.style.display = 'none';
        const goodsBlock = document.getElementById('goodsAdminAdd');
        if (goodsBlock) goodsBlock.style.display = 'none';
    }
    
    initDemoData();
    renderAll();
    showPage('main');
}

function showPage(page) {
    document.getElementById('page-main').style.display = page === 'main' ? 'block' : 'none';
    document.getElementById('page-about').style.display = page === 'about' ? 'block' : 'none';
    document.getElementById('page-goods').style.display = page === 'goods' ? 'block' : 'none';
    document.getElementById('page-admin').style.display = page === 'admin' ? 'block' : 'none';
    
    const links = document.querySelectorAll('.nav a');
    links.forEach(link => link.classList.remove('active'));
    if (page === 'main') links[0]?.classList.add('active');
    if (page === 'about') links[1]?.classList.add('active');
    if (page === 'goods') links[2]?.classList.add('active');
    if (page === 'admin') links[3]?.classList.add('active');
    
    if (page === 'admin') {
        loadAdminStats();
        renderExpiringItems();
        loadOperationsLog();
        updateAdminCharts();
        switchAdminTab('stats');
    }
    if (page === 'main') updateMainChart();
    if (page === 'goods') renderGoodsItems();
}

function logout() {
    sessionStorage.clear();
    location.reload();
}

function addLog(action, product = '', amount = 0) {
    operationsLog.unshift({ 
        id: Date.now(), 
        date: new Date().toLocaleString(), 
        action, 
        product, 
        amount, 
        user: currentUser?.name 
    });
    if (operationsLog.length > 200) operationsLog.pop();
    localStorage.setItem('imperial_log', JSON.stringify(operationsLog));
}

// ========== ДЕМО-ДАННЫЕ ==========
function initDemoData() {
    if (loans.length === 0) {
        const today = new Date().toISOString().split('T')[0];
        loans = [
            { id: 1, clientName: 'Александр Воронов', productName: 'Кольцо 585 проба', category: 'gold', loanAmount: 20000, estimatedPrice: 25000, loanDate: today, dueDate: new Date(Date.now()+30*86400000).toISOString().split('T')[0], status: 'active' },
            { id: 2, clientName: 'Елена Морозова', productName: 'iPhone 15 Pro', category: 'electronics', loanAmount: 76000, estimatedPrice: 95000, loanDate: today, dueDate: new Date(Date.now()+30*86400000).toISOString().split('T')[0], status: 'active' },
            { id: 3, clientName: 'Дмитрий Кузнецов', productName: 'Дрель Makita', category: 'tools', loanAmount: 9000, estimatedPrice: 12000, loanDate: today, dueDate: new Date(Date.now()+30*86400000).toISOString().split('T')[0], status: 'active' },
            { id: 4, clientName: 'Ольга Серебрякова', productName: 'Часы Omega', category: 'watches', loanAmount: 135000, estimatedPrice: 180000, loanDate: today, dueDate: new Date(Date.now()+30*86400000).toISOString().split('T')[0], status: 'active' },
            { id: 5, clientName: 'Игорь Петров', productName: 'Цепочка золотая', category: 'gold', loanAmount: 35000, estimatedPrice: 45000, loanDate: today, dueDate: new Date(Date.now()+30*86400000).toISOString().split('T')[0], status: 'active' }
        ];
        localStorage.setItem('imperial_loans', JSON.stringify(loans));
    }
    if (saleItems.length === 0) {
        saleItems = [
            { id: 101, productName: 'MacBook Pro 14"', category: 'electronics', price: 55000 },
            { id: 102, productName: 'Цепочка золотая 585', category: 'gold', price: 12000 },
            { id: 103, productName: 'Набор инструментов', category: 'tools', price: 8000 },
            { id: 104, productName: 'Часы Rolex Datejust', category: 'watches', price: 450000 }
        ];
        localStorage.setItem('imperial_sale', JSON.stringify(saleItems));
    }
}

// ========== ОПЕРАЦИИ С ЗАЙМАМИ ==========
function addLoan() {
    if (currentUser.role !== 'admin' && currentUser.role !== 'cashier') { 
        alert('Нет прав для выдачи займов'); 
        return; 
    }
    
    const name = document.getElementById('clientName').value.trim();
    const product = document.getElementById('productName').value.trim();
    const category = document.getElementById('productCategory').value;
    const estimate = parseInt(document.getElementById('estimatedPrice').value);
    const amount = parseInt(document.getElementById('loanAmount').value);
    const term = parseInt(document.getElementById('loanTerm').value);
    
    if (!name || !product || !estimate || !amount) { 
        alert('Заполните все обязательные поля!'); 
        return; 
    }
    if (amount > estimate * 0.8) { 
        alert(`Максимальная сумма займа: ${Math.round(estimate*0.8)} ₽`); 
        return; 
    }
    if (term > 30) { 
        alert('Максимальный срок займа — 30 дней'); 
        return; 
    }
    
    const newId = Math.max(...loans.map(l=>l.id), 0) + 1;
    const today = new Date().toISOString().split('T')[0];
    const dueDate = new Date(Date.now() + term * 86400000).toISOString().split('T')[0];
    
    loans.push({ 
        id: newId, 
        clientName: name, 
        productName: product, 
        category, 
        loanAmount: amount, 
        estimatedPrice: estimate, 
        loanDate: today, 
        dueDate: dueDate, 
        status: 'active' 
    });
    
    localStorage.setItem('imperial_loans', JSON.stringify(loans));
    addLog(`Выдан займ клиенту ${name} на сумму ${amount.toLocaleString()} ₽`, product, amount);
    
    document.getElementById('clientName').value = '';
    document.getElementById('productName').value = '';
    document.getElementById('estimatedPrice').value = '';
    document.getElementById('loanAmount').value = '';
    document.getElementById('loanTerm').value = '30';
    
    renderAll();
    alert(`✅ Займ оформлен! К возврату: ${Math.round(amount + amount * 0.5 / 100 * term).toLocaleString()} ₽`);
}

function redeemLoan(id) {
    const loan = loans.find(l => l.id === id);
    if (!loan) return;
    
    const days = Math.max(1, Math.ceil((new Date() - new Date(loan.loanDate)) / 86400000));
    const total = Math.round(loan.loanAmount + loan.loanAmount * 0.5 / 100 * Math.min(days, 30));
    
    if (confirm(`💰 Выкуп залога\n\nТовар: ${loan.productName}\nКлиент: ${loan.clientName}\nСумма выкупа: ${total.toLocaleString()} ₽\n\nПродолжить?`)) {
        loans = loans.filter(l => l.id !== id);
        localStorage.setItem('imperial_loans', JSON.stringify(loans));
        addLog(`Выкуплен залог: ${loan.productName} (${loan.clientName})`, loan.productName, total);
        renderAll();
        alert(`✅ Выкуп оформлен! Сумма: ${total.toLocaleString()} ₽`);
    }
}

function moveToSale(id) {
    const loan = loans.find(l => l.id === id);
    if (!loan) return;
    
    const price = Math.round(loan.estimatedPrice * 0.7);
    if (confirm(`📦 Переместить в продажу\n\nТовар: ${loan.productName}\nЦена: ${price.toLocaleString()} ₽\n\nПродолжить?`)) {
        saleItems.push({ 
            id: Date.now(), 
            productName: loan.productName, 
            category: loan.category, 
            price: price 
        });
        loans = loans.filter(l => l.id !== id);
        localStorage.setItem('imperial_loans', JSON.stringify(loans));
        localStorage.setItem('imperial_sale', JSON.stringify(saleItems));
        addLog(`Перемещен в продажу: ${loan.productName}`, loan.productName, price);
        renderAll();
        if (document.getElementById('page-goods').style.display === 'block') renderGoodsItems();
    }
}

function sellItem(id) {
    const item = saleItems.find(i => i.id === id);
    if (!item) return;
    
    if (confirm(`🛒 Продажа товара\n\nТовар: ${item.productName}\nЦена: ${item.price.toLocaleString()} ₽\n\nПродолжить?`)) {
        saleItems = saleItems.filter(i => i.id !== id);
        localStorage.setItem('imperial_sale', JSON.stringify(saleItems));
        addLog(`ПРОДАН товар: ${item.productName}`, item.productName, item.price);
        renderAll();
        if (document.getElementById('page-goods').style.display === 'block') renderGoodsItems();
        alert(`✅ Товар продан за ${item.price.toLocaleString()} ₽`);
    }
}

// ========== ТОВАРЫ ==========
function addGoodsItem() {
    if (currentUser.role !== 'admin' && currentUser.role !== 'cashier') {
        alert('Нет прав для добавления товаров');
        return;
    }
    
    const name = document.getElementById('newProductName').value.trim();
    const category = document.getElementById('newProductCategory').value;
    const price = parseInt(document.getElementById('newProductPrice').value);
    
    if (!name || !price) {
        alert('Заполните название и цену товара!');
        return;
    }
    
    if (price <= 0) {
        alert('Цена должна быть больше 0!');
        return;
    }
    
    const newId = Date.now();
    saleItems.push({
        id: newId,
        productName: name,
        category: category,
        price: price
    });
    
    localStorage.setItem('imperial_sale', JSON.stringify(saleItems));
    addLog(`Добавлен товар в продажу: ${name}`, name, price);
    
    document.getElementById('newProductName').value = '';
    document.getElementById('newProductPrice').value = '';
    
    renderGoodsItems();
    if (document.getElementById('page-main').style.display === 'block') renderSaleItems();
    alert(`✅ Товар "${name}" добавлен в продажу!`);
}

function filterGoods(category) {
    if (category) {
        currentGoodsFilter = category;
        const btns = document.querySelectorAll('.filter-btn');
        btns.forEach(btn => {
            if (btn.dataset.category === category) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }
    
    currentGoodsSearch = document.getElementById('goodsSearchInput')?.value.toLowerCase() || '';
    renderGoodsItems();
}

function renderGoodsItems() {
    const grid = document.getElementById('saleItemsGrid');
    if (!grid) return;
    
    let filtered = [...saleItems];
    
    if (currentGoodsFilter !== 'all') {
        filtered = filtered.filter(item => item.category === currentGoodsFilter);
    }
    
    if (currentGoodsSearch) {
        filtered = filtered.filter(item => item.productName.toLowerCase().includes(currentGoodsSearch));
    }
    
    if (filtered.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:40px;">🏷️ Нет товаров в продаже</div>';
        return;
    }
    
    grid.innerHTML = filtered.map(item => `
        <div class="product-card">
            <div class="product-image">${categoryIcons[item.category] || '🏷️'}</div>
            <div class="product-info">
                <div class="product-title">${escapeHtml(item.productName)}</div>
                <div class="product-category" style="font-size: 12px; color: var(--text-muted);">${categoryNames[item.category]}</div>
                <div class="product-price">${item.price.toLocaleString()} ₽</div>
                <button class="btn-emerald" style="width: 100%;" onclick="sellItem(${item.id})">🛒 Купить</button>
            </div>
        </div>
    `).join('');
}

// ========== ОТРИСОВКА ==========
function renderLoans() {
    const tbody = document.getElementById('loansBody');
    if (!tbody) return;
    
    const search = document.getElementById('searchLoan')?.value.toLowerCase() || '';
    const filtered = loans.filter(l => l.clientName.toLowerCase().includes(search));
    
    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:40px;">📭 Нет активных залогов</td></tr>';
        return;
    }
    
    tbody.innerHTML = filtered.map(l => `
        <tr>
            <td>${l.id}</td>
            <td><strong>${escapeHtml(l.clientName)}</strong></td>
            <td>${escapeHtml(l.productName)}</td>
            <td>${categoryNames[l.category]}</td>
            <td>${l.loanAmount.toLocaleString()} ₽</td>
            <td class="status-active">● Активен</td>
            <td>
                <button class="btn-small" onclick="redeemLoan(${l.id})">💰 Выкуп</button>
                <button class="btn-small btn-outline-small" onclick="moveToSale(${l.id})">📦 В продажу</button>
            </td>
        </tr>
    `).join('');
}

function renderSaleItems() {
    const grid = document.getElementById('saleItemsGrid');
    if (!grid) return;
    
    if (saleItems.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:40px;">🏷️ Нет товаров в продаже</div>';
        return;
    }
    
    grid.innerHTML = saleItems.map(i => `
        <div class="product-card">
            <div class="product-image">${categoryIcons[i.category] || '🏷️'}</div>
            <div class="product-info">
                <div class="product-title">${escapeHtml(i.productName)}</div>
                <div class="product-price">${i.price.toLocaleString()} ₽</div>
                <button class="btn-emerald" onclick="sellItem(${i.id})">🛒 Купить</button>
            </div>
        </div>
    `).join('');
}

function renderStats() {
    const totalAmount = loans.reduce((s, l) => s + l.loanAmount, 0);
    document.getElementById('heroActiveLoans').innerText = loans.length;
    document.getElementById('heroTotalAmount').innerText = totalAmount.toLocaleString() + ' ₽';
    document.getElementById('heroForSale').innerText = saleItems.length;
}

function renderAll() {
    renderLoans();
    renderSaleItems();
    renderStats();
    if (document.getElementById('page-goods').style.display === 'block') renderGoodsItems();
}

// ========== ГРАФИКИ ==========
function updateMainChart() {
    const counts = { gold: 0, electronics: 0, tools: 0, watches: 0 };
    loans.forEach(l => { if (counts[l.category] !== undefined) counts[l.category]++; });
    
    const labels = ['💎 Золото', '📱 Электроника', '🔧 Инструмент', '⌚ Часы'];
    const data = [counts.gold, counts.electronics, counts.tools, counts.watches];
    const ctx = document.getElementById('categoryBarChart')?.getContext('2d');
    if (!ctx) return;
    
    if (charts.mainChart) charts.mainChart.destroy();
    charts.mainChart = new Chart(ctx, {
        type: 'bar',
        data: { 
            labels: labels, 
            datasets: [{ 
                label: 'Количество залогов', 
                data: data, 
                backgroundColor: '#2ecc71', 
                borderRadius: 8 
            }] 
        },
        options: { 
            responsive: true, 
            maintainAspectRatio: true,
            scales: { 
                y: { beginAtZero: true, ticks: { stepSize: 1, color: '#e8e8e8' }, grid: { color: '#333' } }, 
                x: { ticks: { color: '#e8e8e8' }, grid: { color: '#333' } } 
            }, 
            plugins: { legend: { labels: { color: '#e8e8e8' } } } 
        }
    });
}

function updateAdminCharts() {
    const counts = { gold: 0, electronics: 0, tools: 0, watches: 0 };
    loans.forEach(l => { if (counts[l.category] !== undefined) counts[l.category]++; });
    
    const categoryLabels = ['Золото', 'Электроника', 'Инструмент', 'Часы'];
    const countData = [counts.gold, counts.electronics, counts.tools, counts.watches];
    
    const ctx1 = document.getElementById('adminCategoryChart')?.getContext('2d');
    if (ctx1) {
        if (charts.adminCategory) charts.adminCategory.destroy();
        charts.adminCategory = new Chart(ctx1, {
            type: 'doughnut',
            data: { labels: categoryLabels, datasets: [{ data: countData, backgroundColor: ['#2ecc71', '#27ae60', '#1e8449', '#145a32'] }] },
            options: { responsive: true, plugins: { legend: { labels: { color: '#e8e8e8' } } } }
        });
    }
    
    const sums = { gold: 0, electronics: 0, tools: 0, watches: 0 };
    loans.forEach(l => { if (sums[l.category] !== undefined) sums[l.category] += l.loanAmount; });
    
    const ctx2 = document.getElementById('adminAmountChart')?.getContext('2d');
    if (ctx2) {
        if (charts.adminAmount) charts.adminAmount.destroy();
        charts.adminAmount = new Chart(ctx2, {
            type: 'bar',
            data: { labels: categoryLabels, datasets: [{ label: 'Сумма (₽)', data: [sums.gold, sums.electronics, sums.tools, sums.watches], backgroundColor: '#2ecc71', borderRadius: 8 }] },
            options: { responsive: true, scales: { y: { ticks: { color: '#e8e8e8' }, grid: { color: '#333' } }, x: { ticks: { color: '#e8e8e8' } } }, plugins: { legend: { labels: { color: '#e8e8e8' } } } }
        });
    }
    
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        last7Days.push(d.toISOString().split('T')[0]);
    }
    const trendData = last7Days.map(date => loans.filter(l => l.loanDate === date).length);
    
    const ctx3 = document.getElementById('adminTrendChart')?.getContext('2d');
    if (ctx3) {
        if (charts.adminTrend) charts.adminTrend.destroy();
        charts.adminTrend = new Chart(ctx3, {
            type: 'line',
            data: { labels: last7Days.map(d => d.slice(5)), datasets: [{ label: 'Новых займов', data: trendData, borderColor: '#2ecc71', backgroundColor: 'rgba(46, 204, 113, 0.1)', fill: true, tension: 0.3 }] },
            options: { responsive: true, scales: { y: { ticks: { color: '#e8e8e8' }, grid: { color: '#333' } }, x: { ticks: { color: '#e8e8e8' } } }, plugins: { legend: { labels: { color: '#e8e8e8' } } } }
        });
    }
    
    const saleCounts = { gold: 0, electronics: 0, tools: 0, watches: 0 };
    saleItems.forEach(i => { if (saleCounts[i.category] !== undefined) saleCounts[i.category]++; });
    
    const ctx4 = document.getElementById('adminSaleChart')?.getContext('2d');
    if (ctx4) {
        if (charts.adminSale) charts.adminSale.destroy();
        charts.adminSale = new Chart(ctx4, {
            type: 'pie',
            data: { labels: categoryLabels, datasets: [{ data: [saleCounts.gold, saleCounts.electronics, saleCounts.tools, saleCounts.watches], backgroundColor: ['#2ecc71', '#27ae60', '#1e8449', '#145a32'] }] },
            options: { responsive: true, plugins: { legend: { labels: { color: '#e8e8e8' } } } }
        });
    }
}

// ========== АДМИН ФУНКЦИИ ==========
function loadAdminStats() {
    const statsContainer = document.getElementById('adminStats');
    if (!statsContainer) return;
    
    const totalLoans = loans.length;
    const totalAmount = loans.reduce((s, l) => s + l.loanAmount, 0);
    const totalSaleItems = saleItems.length;
    const totalSaleValue = saleItems.reduce((s, i) => s + i.price, 0);
    const expiredSoon = loans.filter(l => {
        const daysLeft = Math.ceil((new Date(l.dueDate) - new Date()) / 86400000);
        return daysLeft <= 3 && daysLeft > 0;
    }).length;
    
    statsContainer.innerHTML = `
        <div class="stat-card"><div class="stat-number">${totalLoans}</div><div>Активных залогов</div></div>
        <div class="stat-card"><div class="stat-number">${totalAmount.toLocaleString()} ₽</div><div>Сумма займов</div></div>
        <div class="stat-card"><div class="stat-number">${totalSaleItems}</div><div>Товаров в продаже</div></div>
        <div class="stat-card"><div class="stat-number">${totalSaleValue.toLocaleString()} ₽</div><div>Стоимость товаров</div></div>
        <div class="stat-card"><div class="stat-number">${expiredSoon}</div><div>Истекают скоро</div></div>
    `;
}

function renderExpiringItems() {
    const container = document.getElementById('expiringList');
    if (!container) return;
    
    const expiring = loans.filter(l => {
        const daysLeft = Math.ceil((new Date(l.dueDate) - new Date()) / 86400000);
        return daysLeft <= 3 && daysLeft > 0;
    });
    
    if (expiring.length === 0) {
        container.innerHTML = '<p style="padding: 20px; text-align: center;">✅ Нет истекающих залогов</p>';
        return;
    }
    
    container.innerHTML = expiring.map(l => {
        const daysLeft = Math.ceil((new Date(l.dueDate) - new Date()) / 86400000);
        return `
            <div class="expiring-card">
                <div><strong>${escapeHtml(l.clientName)}</strong> — ${escapeHtml(l.productName)}</div>
                <div>Осталось дней: ${daysLeft}</div>
                <button class="btn-small" onclick="redeemLoan(${l.id})">💰 Выкупить</button>
            </div>
        `;
    }).join('');
}

function loadOperationsLog() {
    const container = document.getElementById('operationsLog');
    if (!container) return;
    
    if (operationsLog.length === 0) {
        container.innerHTML = '<p style="padding: 20px; text-align: center;">📭 Нет операций</p>';
        return;
    }
    
    container.innerHTML = operationsLog.slice(0, 50).map(log => `
        <div class="log-entry">
            <div style="display: flex; justify-content: space-between; flex-wrap: wrap;">
                <span>${log.date}</span>
                <span style="color: var(--emerald);">${log.user}</span>
            </div>
            <div>${log.action}</div>
            ${log.amount ? `<div style="color: var(--emerald);">💰 ${log.amount.toLocaleString()} ₽</div>` : ''}
        </div>
    `).join('');
}

function switchAdminTab(tab) {
    document.querySelectorAll('.admin-tab').forEach((btn, i) => {
        btn.classList.remove('active');
        if ((tab === 'stats' && i === 0) || (tab === 'charts' && i === 1) || (tab === 'operations' && i === 2)) {
            btn.classList.add('active');
        }
    });
    
    document.getElementById('adminTabStats').style.display = tab === 'stats' ? 'block' : 'none';
    document.getElementById('adminTabCharts').style.display = tab === 'charts' ? 'block' : 'none';
    document.getElementById('adminTabOperations').style.display = tab === 'operations' ? 'block' : 'none';
    
    if (tab === 'charts') updateAdminCharts();
    if (tab === 'operations') loadOperationsLog();
}

function exportFullReport() {
    const report = {
        company: "Империал Ломбард - Нижний Новгород",
        date: new Date().toLocaleString(),
        loans: loans,
        saleItems: saleItems,
        operationsLog: operationsLog.slice(0, 100),
        summary: {
            totalLoans: loans.length,
            totalLoanAmount: loans.reduce((s, l) => s + l.loanAmount, 0),
            totalSaleItems: saleItems.length,
            totalSaleValue: saleItems.reduce((s, i) => s + i.price, 0)
        }
    };
    
    const dataStr = JSON.stringify(report, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `imperial_lombard_nn_report_${new Date().toISOString().slice(0, 19)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    alert('📎 Отчет экспортирован!');
}

function showLawInfo() {
    alert('Федеральный закон № 358-ФЗ "О ломбардах"\n\n• Регулирует деятельность ломбардов\n• Максимальная ставка - 0.5% в день\n• Залог хранится бесплатно 30 дней\n• Невостребованные вещи реализуются через 30 дней');
}

function showRates() {
    alert('💰 Ставки Империал Ломбард (Нижний Новгород):\n\n• 0.5% в день от суммы займа\n• Оценка - бесплатно\n• Хранение залога - бесплатно (30 дней)\n• Комиссий и скрытых платежей - НЕТ');
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

document.addEventListener('DOMContentLoaded', function() {
    if (!checkAuth()) {
        document.getElementById('authModal').style.display = 'flex';
    }
});