/**
 * AI 热点雷达 - 前端逻辑 (HotPulse 风格)
 */

const API_BASE = 'http://localhost:8000/api';

let trendChart = null;
let categoryChart = null;

let userConfig = {
    apiKey: '',
    model: 'openai/gpt-3.5-turbo',
    frequency: '5min',
    sources: []
};

async function loadDashboard() {
    try {
        showLoading(true);
        const [hotspotsRes, trendsRes, categoriesRes] = await Promise.all([
            fetch(`${API_BASE}/hotspots`),
            fetch(`${API_BASE}/trends`),
            fetch(`${API_BASE}/categories`),
        ]);

        if (!hotspotsRes.ok) throw new Error('热点接口不可用');

        const hotspotsData = await hotspotsRes.json();
        const trendsData = await trendsRes.json();
        const categoriesData = await categoriesRes.json();

        updateStats(hotspotsData.items);
        renderHotstream(hotspotsData.items);
        renderTrendChart(trendsData);
        renderCategoryChart(categoriesData);

        document.getElementById('update-time').textContent = new Date().toLocaleTimeString('zh-CN');
        hideOfflineBanner();
    } catch (error) {
        console.error('加载数据失败:', error);
        showOfflineMode();
    } finally {
        showLoading(false);
    }
}

function showLoading(show) {
    const btn = document.querySelector('button[onclick="refreshData()"]');
    if (show) {
        btn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> 扫描中...';
        btn.disabled = true;
    } else {
        btn.innerHTML = '<i class="fas fa-scan"></i> 立即扫描';
        btn.disabled = false;
    }
}

function showOfflineMode() {
    const banner = document.getElementById('offline-banner');
    if (banner) {
        banner.classList.remove('hidden');
        requestAnimationFrame(() => {
            banner.classList.remove('translate-y-full');
        });
    }
}

function hideOfflineBanner() {
    const banner = document.getElementById('offline-banner');
    if (banner) {
        banner.classList.add('translate-y-full');
        setTimeout(() => banner.classList.add('hidden'), 300);
    }
}

function updateStats(hotspots) {
    const total = hotspots.length;
    const today = hotspots.filter(h => {
        const d = new Date(h.created_at || Date.now());
        const today = new Date();
        return d.toDateString() === today.toDateString();
    }).length;
    const urgent = hotspots.filter(h => h.heat_score >= 80).length;
    const monitor = new Set(hotspots.map(h => h.source)).size;

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-today').textContent = today;
    document.getElementById('stat-urgent').textContent = urgent;
    document.getElementById('stat-monitor').textContent = monitor;
}

function getPriorityBadge(score) {
    if (score >= 80) return '<span class="badge-high text-xs font-bold px-2 py-1 rounded uppercase">HIGH</span>';
    if (score >= 50) return '<span class="badge-medium text-xs font-bold px-2 py-1 rounded uppercase">MEDIUM</span>';
    return '<span class="badge-low text-xs font-bold px-2 py-1 rounded uppercase">LOW</span>';
}

function getSourceIcon(source) {
    const icons = {
        '微博': '<i class="fas fa-weibo text-rose-500"></i>',
        'B站': '<i class="fas fa-play text-blue-500"></i>',
        '知乎': '<i class="fas fa-question text-green-500"></i>',
        'GitHub Trending': '<i class="fab fa-github text-slate-400"></i>',
        '百度热搜': '<i class="fas fa-search text-amber-500"></i>',
    };
    return icons[source] || '<i class="fas fa-globe text-slate-600"></i>';
}

function renderHotstream(hotspots) {
    const container = document.getElementById('hotstream-list');
    container.innerHTML = '';

    if (!hotspots || hotspots.length === 0) {
        container.innerHTML = `
            <div class="p-12 text-center text-slate-500">
                <i class="fas fa-inbox text-4xl mb-4 opacity-30"></i>
                <p class="font-medium">暂无热点数据</p>
                <p class="text-xs text-slate-600 mt-1">点击"立即扫描"获取最新热点</p>
            </div>
        `;
        return;
    }

    hotspots.forEach((hotspot, index) => {
        const priorityBadge = getPriorityBadge(hotspot.heat_score);
        const sourceIcon = getSourceIcon(hotspot.source);
        const heatColor = hotspot.heat_score >= 80 ? 'text-rose-400' : hotspot.heat_score >= 50 ? 'text-amber-400' : 'text-emerald-400';
        const relevance = Math.min(95, Math.max(60, Math.floor(70 + Math.random() * 25)));
        const summary = hotspot.ai_summary || '暂无 AI 摘要，点击查看深度分析';

        const item = document.createElement('div');
        item.className = `hot-item group p-4 border border-white/[0.04] bg-[rgba(255,255,255,0.02)] rounded-lg cursor-pointer`;
        item.onclick = () => viewHotspotDetail(hotspot.id);

        item.innerHTML = `
            <div class="flex items-start justify-between mb-3">
                <div class="flex items-center gap-2">
                    ${priorityBadge}
                    <span class="text-xs font-mono text-slate-500">#${hotspot.id}</span>
                </div>
                <span class="text-xs text-slate-500 font-mono">${new Date(hotspot.created_at || Date.now()).toLocaleTimeString('zh-CN')}</span>
            </div>
            <div class="flex items-center gap-2 mb-2">
                <div class="w-6 h-6 rounded flex items-center justify-center source-tag text-[10px]">
                    ${sourceIcon}
                </div>
                <span class="text-xs text-slate-400 font-mono">${hotspot.source}</span>
                <span class="w-1 h-1 bg-slate-700 rounded-full mx-1"></span>
                <span class="text-[10px] model-tag px-2 py-0.5 rounded">Claude Opus 4.6</span>
            </div>
            <h4 class="text-sm font-bold text-white mb-1.5 group-hover:text-cyan-400 transition-colors line-clamp-2">
                ${hotspot.title}
            </h4>
            <p class="text-xs text-slate-400 mb-3 leading-relaxed line-clamp-2">
                ${summary}
            </p>
            <div class="flex items-center justify-between pt-3 border-t border-white/[0.03]">
                <div class="flex items-center gap-1">
                    <i class="fas fa-percentage text-[10px] text-slate-500"></i>
                    <span class="text-[11px] text-slate-400 font-mono">相关性 ${relevance}%</span>
                </div>
                <span class="text-xs font-mono ${heatColor}">${hotspot.heat_score}</span>
            </div>
        `;
        container.appendChild(item);
    });
}

function renderTrendChart(data) {
    const canvas = document.getElementById('trendChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (trendChart) trendChart.destroy();

    trendChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.map(d => d.date),
            datasets: [{
                label: '热度得分',
                data: data.map(d => d.heat_score),
                borderColor: '#22d3ee',
                backgroundColor: 'rgba(34, 211, 238, 0.05)',
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 3,
                pointHoverRadius: 5,
                pointBackgroundColor: '#22d3ee',
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(5, 5, 8, 0.9)',
                    titleColor: '#fff',
                    bodyColor: '#cbd5e1',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    cornerRadius: 6,
                    padding: 8,
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255,255,255,0.03)' },
                    ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 11 } },
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.03)' },
                    ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 11 } },
                }
            }
        }
    });
}

function renderCategoryChart(data) {
    const canvas = document.getElementById('categoryChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (categoryChart) categoryChart.destroy();

    const colors = ['#22d3ee', '#a855f7', '#ef4444', '#f472b6', '#34d399', '#fbbf24', '#60a5fa', '#818cf8'];

    categoryChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: data.map(d => d.category),
            datasets: [{
                data: data.map(d => d.count),
                backgroundColor: colors.slice(0, data.length),
                borderWidth: 0,
                hoverOffset: 4,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '70%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#94a3b8',
                        font: { family: 'Inter', size: 11 },
                        padding: 16,
                        boxWidth: 10,
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(5, 5, 8, 0.9)',
                    titleColor: '#fff',
                    bodyColor: '#cbd5e1',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    cornerRadius: 6,
                    callbacks: {
                        label: function(context) {
                            return `${context.label}: ${context.parsed} 个`;
                        }
                    }
                }
            }
        }
    });
}

// ========== 热点详情 ==========
async function viewHotspotDetail(id) {
    try {
        const resp = await fetch(`${API_BASE}/hotspots/${id}`);
        const hotspot = await resp.json();

        const modal = document.getElementById('detail-modal');
        const content = document.getElementById('detail-modal-body');

        const priorityBadge = getPriorityBadge(hotspot.heat_score);
        const sourceIcon = getSourceIcon(hotspot.source);

        content.innerHTML = `
            <div class="space-y-5">
                <div>
                    <span class="text-xs font-mono text-slate-500 uppercase tracking-wider">热点来源</span>
                    <h2 class="text-xl font-bold text-white mt-1">${hotspot.title}</h2>
                    <div class="flex items-center gap-3 mt-3">
                        ${priorityBadge}
                        <div class="flex items-center gap-2">
                            <div class="w-5 h-5 rounded flex items-center justify-center source-tag text-[10px]">
                                ${sourceIcon}
                            </div>
                            <span class="text-xs text-slate-400 font-mono">${hotspot.source}</span>
                        </div>
                        <span class="text-xs font-mono text-slate-400">热度: ${hotspot.heat_score}</span>
                    </div>
                </div>

                <div class="pt-4 border-t border-white/[0.05]">
                    <span class="text-xs font-mono text-slate-500 uppercase tracking-wider block mb-2">AI 深度摘要</span>
                    <p class="text-slate-300 leading-relaxed">${hotspot.ai_summary || '暂无 AI 摘要，点击下方按钮生成分析'}</p>
                </div>

                <div class="grid grid-cols-2 gap-4 pt-4 border-t border-white/[0.05]">
                    <div>
                        <span class="text-xs font-mono text-slate-500 uppercase tracking-wider block mb-1">分类</span>
                        <span class="text-sm text-white">${hotspot.category}</span>
                    </div>
                    <div>
                        <span class="text-xs font-mono text-slate-500 uppercase tracking-wider block mb-1">情感得分</span>
                        <span class="text-sm font-mono text-white">${hotspot.sentiment_score ?? 'N/A'}</span>
                    </div>
                </div>

                <div class="pt-6 flex gap-3">
                    <button onclick="analyzeHotspot(${id})" class="flex-1 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-xl transition-all hover:shadow-lg hover:shadow-cyan-500/30 font-medium shadow-lg shadow-cyan-500/20 text-sm">
                        重新 AI 分析
                    </button>
                    <button onclick="closeDetailModal()" class="flex-1 py-3 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl transition-all border border-white/[0.08] font-medium text-sm">
                        关闭
                    </button>
                </div>
            </div>
        `;

        modal.classList.remove('hidden');
        requestAnimationFrame(() => {
            document.getElementById('detail-modal-content').classList.remove('scale-95', 'opacity-0');
            document.getElementById('detail-modal-content').classList.add('scale-100', 'opacity-100');
            modal.querySelector('.backdrop-blur-sm').classList.remove('opacity-0');
        });
    } catch (error) {
        console.error('获取热点详情失败:', error);
        alert('获取热点详情失败');
    }
}

function closeDetailModal() {
    const modal = document.getElementById('detail-modal');
    const content = document.getElementById('detail-modal-content');
    content.classList.remove('scale-100', 'opacity-100');
    content.classList.add('scale-95', 'opacity-0');
    modal.querySelector('.backdrop-blur-sm').classList.add('opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 300);
}

async function analyzeHotspot(id) {
    try {
        const btn = event.target;
        btn.innerHTML = '<i class="fas fa-circle-notch fa-spin mr-2"></i> 分析中...';
        btn.disabled = true;

        const resp = await fetch(`${API_BASE}/hotspots/${id}/analyze`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
        });
        const result = await resp.json();
        const analysis = result.analysis;

        loadDashboard();
        closeDetailModal();

        alert(`AI 分析完成：\n情感：${analysis.sentiment}\n得分：${analysis.sentiment_score}\n摘要：${analysis.summary}`);
    } catch (error) {
        console.error('AI 分析失败:', error);
        alert('AI 分析失败，请稍后重试');
    } finally {
        const btn = event.target;
        btn.disabled = false;
    }
}

async function generateReport() {
    try {
        const resp = await fetch(`${API_BASE}/report/daily`);
        const data = await resp.json();
        document.getElementById('report-content').textContent = data.report;
    } catch (error) {
        console.error('生成报告失败:', error);
        alert('生成报告失败');
    }
}

function closeReportModal() {
    const modal = document.getElementById('report-modal');
    const content = modal.querySelector('.shadow-2xl');
    content.classList.remove('scale-100', 'opacity-100');
    content.classList.add('scale-95', 'opacity-0');
    modal.querySelector('.backdrop-blur-sm').classList.add('opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 300);
}

// ========== 信息源配置 ==========
async function openConfigModal() {
    await loadSourcesFromAPI();
    document.getElementById('config-api-key').value = userConfig.apiKey || '';
    document.getElementById('config-model').value = userConfig.model;
    document.querySelectorAll('input[name="config-frequency"]').forEach(rb => {
        rb.checked = rb.value === userConfig.frequency;
    });
    document.getElementById('config-modal').classList.remove('hidden');
    requestAnimationFrame(() => {
        document.getElementById('config-modal-content').classList.remove('scale-95', 'opacity-0');
        document.getElementById('config-modal-content').classList.add('scale-100', 'opacity-100');
        document.querySelector('#config-modal .backdrop-blur-sm').classList.remove('opacity-0');
    });
}

function closeConfigModal() {
    const modal = document.getElementById('config-modal');
    const content = document.getElementById('config-modal-content');
    content.classList.remove('scale-100', 'opacity-100');
    content.classList.add('scale-95', 'opacity-0');
    modal.querySelector('.backdrop-blur-sm').classList.add('opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 300);
}

async function loadSourcesFromAPI() {
    try {
        const resp = await fetch(`${API_BASE}/sources`);
        const sources = await resp.json();
        const container = document.getElementById('config-sources-list');
        container.innerHTML = '';

        sources.forEach(s => {
            const icon = getSourceIcon(s.name);
            const item = document.createElement('label');
            item.className = 'flex items-center gap-3 p-3 bg-slate-900/50 border border-white/[0.08] rounded-lg hover:border-cyan-500/50 transition-all cursor-pointer group';
            item.innerHTML = `
                <input type="checkbox" id="config-source-${s.name.toLowerCase()}" 
                    ${s.enabled ? 'checked' : ''} 
                    class="rounded text-emerald-500 focus:ring-emerald-500 bg-slate-800 border-white/[0.1]">
                <div class="flex-1">
                    <div class="flex items-center gap-2">
                        <span class="text-sm text-slate-200 group-hover:text-white transition-colors">${icon} ${s.name}</span>
                        <span class="text-xs text-slate-500 font-mono">${s.type}</span>
                    </div>
                    <p class="text-xs text-slate-500 mt-1">${s.description}</p>
                </div>
            `;
            container.appendChild(item);
        });
    } catch (error) {
        console.error('加载信息源配置失败:', error);
    }
}

async function saveConfig() {
    try {
        const apiKey = document.getElementById('config-api-key').value;
        const model = document.getElementById('config-model').value;
        const frequency = document.querySelector('input[name="config-frequency"]:checked').value;

        userConfig.apiKey = apiKey;
        userConfig.model = model;
        userConfig.frequency = frequency;

        const checkboxes = document.querySelectorAll('input[type="checkbox"][id^="config-source-"]');
        const updates = [];
        checkboxes.forEach(cb => {
            const sourceName = cb.id.replace('config-source-', '');
            const sourceIdMap = {
                '微博': 1, 'b站': 2, 'bilibili': 3, '知乎': 4,
                'github trending': 5, '百度热搜': 6,
            };
            const sourceId = sourceIdMap[sourceName.toLowerCase()] || 0;
            if (sourceId > 0) {
                updates.push(fetch(`${API_BASE}/sources/toggle`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ source_id: sourceId, enabled: cb.checked }),
                }));
            }
        });
        await Promise.all(updates);

        closeConfigModal();
        loadDashboard();
    } catch (error) {
        console.error('保存配置失败:', error);
        alert('保存配置失败');
    }
}

async function refreshData() {
    await loadDashboard();
}

// 页面切换
function showMainPage() {
    document.getElementById('monitor-page').classList.add('hidden');
    document.getElementById('search-page').classList.add('hidden');
}

// 搜索热点
function searchHotspots() {
    const keyword = document.getElementById('search-input').value.toLowerCase();
    const container = document.getElementById('search-results');
    container.innerHTML = '';

    // 从当前已加载的热点中搜索（需要重新获取所有热点）
    fetch(`${API_BASE}/hotspots`)
        .then(res => res.json())
        .then(data => {
            const results = data.items.filter(h =>
                h.title.toLowerCase().includes(keyword) ||
                h.source.toLowerCase().includes(keyword) ||
                h.category.toLowerCase().includes(keyword)
            );

            if (results.length === 0) {
                container.innerHTML = '<div class="p-4 text-center text-slate-500 text-sm">未找到匹配结果</div>';
                return;
            }

            results.forEach(hotspot => {
                const item = document.createElement('div');
                item.className = 'p-3 border border-white/[0.04] rounded-lg bg-[rgba(255,255,255,0.02)] cursor-pointer hover:bg-[rgba(255,255,255,0.04)] transition-colors';
                item.onclick = () => {
                    showMainPage();
                    viewHotspotDetail(hotspot.id);
                };
                item.innerHTML = `
                    <div class="flex items-center justify-between">
                        <div>
                            <div class="text-sm font-bold text-white">${hotspot.title}</div>
                            <div class="flex items-center gap-2 mt-1">
                                <span class="text-xs text-slate-400 font-mono">${hotspot.source}</span>
                                <span class="text-xs font-mono text-slate-500">${hotspot.category}</span>
                            </div>
                        </div>
                        <span class="text-xs font-mono text-cyan-400">${hotspot.heat_score}</span>
                    </div>
                `;
                container.appendChild(item);
            });
        })
        .catch(err => {
            console.error('搜索失败:', err);
            container.innerHTML = '<div class="p-4 text-center text-rose-500 text-sm">搜索失败</div>';
        });
}

// ========== 监控词功能 ==========
let monitorKeywords = [
    { keyword: 'DeepSeek', enabled: true, hotCount: 0 },
    { keyword: 'AI教程', enabled: true, hotCount: 0 },
    { keyword: '程序员鱼皮', enabled: true, hotCount: 0 },
    { keyword: 'Agent Teams', enabled: true, hotCount: 0 },
    { keyword: 'Claude', enabled: true, hotCount: 3 },
    { keyword: 'Vibe Coding', enabled: true, hotCount: 25 },
];

function addMonitorKeyword() {
    const input = document.getElementById('monitor-keyword-input');
    const keyword = input.value.trim();
    if (!keyword) {
        alert('请输入关键词');
        return;
    }
    if (monitorKeywords.some(m => m.keyword.toLowerCase() === keyword.toLowerCase())) {
        alert('该关键词已存在');
        return;
    }
    monitorKeywords.push({ keyword, enabled: true, hotCount: 0 });
    input.value = '';
    renderMonitorKeywords();
}

function toggleMonitorKeyword(index) {
    monitorKeywords[index].enabled = !monitorKeywords[index].enabled;
    renderMonitorKeywords();
}

function deleteMonitorKeyword(index) {
    monitorKeywords.splice(index, 1);
    renderMonitorKeywords();
}

function renderMonitorKeywords() {
    const container = document.getElementById('monitor-list');
    container.innerHTML = '';

    if (monitorKeywords.length === 0) {
        container.innerHTML = `
            <div class="p-4 border border-white/[0.08] rounded-lg bg-[rgba(255,255,255,0.02)]">
                <div class="flex items-center justify-between">
                    <span class="text-sm text-slate-300">暂无监控词</span>
                    <span class="text-xs text-slate-500 font-mono">--</span>
                </div>
            </div>
        `;
        return;
    }

    monitorKeywords.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = `p-4 border border-white/[0.08] rounded-lg bg-[rgba(255,255,255,0.02)] ${item.enabled ? 'border-cyan-500/20' : ''}`;
        card.innerHTML = `
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                    <button onclick="toggleMonitorKeyword(${index})" class="relative w-10 h-6 rounded-full bg-${item.enabled ? 'cyan-500' : 'slate-600'} transition-all focus:outline-none">
                        <span class="absolute ${item.enabled ? 'right-2' : 'left-2'} top-[2px] w-4 h-4 bg-white rounded-full transition-all"></span>
                    </button>
                    <div>
                        <div class="text-sm font-bold text-white">${item.keyword}</div>
                        <div class="text-xs text-slate-500 font-mono">${item.hotCount} 条热点</div>
                    </div>
                </div>
                <button onclick="deleteMonitorKeyword(${index})" class="text-slate-500 hover:text-rose-500 transition-colors">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        container.appendChild(card);
    });
}

// 在 loadDashboard 中渲染监控词
const originalLoadDashboard = loadDashboard;
loadDashboard = async function() {
    await originalLoadDashboard.call(this);
    renderMonitorKeywords();
};

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    loadDashboard();
});