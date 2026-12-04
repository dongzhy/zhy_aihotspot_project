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
        const filterParams = getFilterParams();
        const [hotspotsRes, trendsRes, categoriesRes] = await Promise.all([
            fetch(`${API_BASE}/hotspots?${filterParams}`),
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

        // 时间格式化
        const createdTime = hotspot.created_at ? new Date(hotspot.created_at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '--';
        const publishTime = hotspot.publish_time ? new Date(hotspot.publish_time).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '--';

        // 互动数据
        const likeCount = hotspot.like_count || 0;
        const retweetCount = hotspot.retweet_count || 0;
        const replyCount = hotspot.reply_count || 0;
        const viewCount = hotspot.view_count || 0;

        // 作者信息
        const authorName = hotspot.author_name || '未知作者';
        const authorVerified = hotspot.author_verified ? '<span class="text-[10px] text-cyan-400 bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/20">认证</span>' : '<span class="text-[10px] text-slate-500">普通</span>';

        // 关键词标签
        const keywords = hotspot.keywords || [];
        const keywordTags = keywords.slice(0, 3).map(k => `<span class="text-[10px] text-slate-400 bg-slate-800/50 px-1.5 py-0.5 rounded border border-slate-700/30">${k}</span>`).join('');

        // 描述内容
        const description = hotspot.description || hotspot.ai_summary || '暂无描述';

        const item = document.createElement('div');
        item.className = `hot-item group p-4 border border-white/[0.04] bg-[rgba(255,255,255,0.02)] rounded-lg cursor-pointer`;
        item.onclick = () => viewHotspotDetail(hotspot.id);

        item.innerHTML = `
            <!-- 顶部：排名 + 时间 -->
            <div class="flex items-start justify-between mb-2">
                <div class="flex items-center gap-2">
                    ${priorityBadge}
                    <span class="text-[10px] font-mono text-slate-500">#${hotspot.id}</span>
                </div>
                <div class="flex items-center gap-1 text-[10px] text-slate-500 font-mono">
                    <span>抓取：${createdTime}</span>
                    <span class="mx-1">|</span>
                    <span>发布：${publishTime}</span>
                </div>
            </div>

            <!-- 来源 + 作者 -->
            <div class="flex items-center gap-2 mb-1.5">
                <div class="w-5 h-5 rounded flex items-center justify-center source-tag text-[9px]">
                    ${sourceIcon}
                </div>
                <span class="text-[10px] text-slate-400 font-mono">${hotspot.source}</span>
                <span class="w-0.5 h-2 bg-slate-700 mx-1"></span>
                <span class="text-[10px] text-slate-400">${authorName}</span>
                ${authorVerified}
            </div>

            <!-- 标题 -->
            <h4 class="text-sm font-bold text-white mb-1.5 group-hover:text-cyan-400 transition-colors line-clamp-1">
                ${hotspot.title}
            </h4>

            <!-- 描述 -->
            <p class="text-xs text-slate-400 mb-2.5 leading-relaxed line-clamp-2">
                ${description}
            </p>

            <!-- 互动数据行 -->
            <div class="flex items-center gap-4 mb-2.5 border-b border-slate-800/30 pb-1">
                <div class="flex items-center gap-1">
                    <i class="fas fa-thumbs-up text-[10px] text-rose-400/60"></i>
                    <span class="text-[10px] text-slate-300 font-mono">${likeCount}</span>
                </div>
                <div class="flex items-center gap-1">
                    <i class="fas fa-retweet text-[10px] text-cyan-400/60"></i>
                    <span class="text-[10px] text-slate-300 font-mono">${retweetCount}</span>
                </div>
                <div class="flex items-center gap-1">
                    <i class="fas fa-comment text-[10px] text-amber-400/60"></i>
                    <span class="text-[10px] text-slate-300 font-mono">${replyCount}</span>
                </div>
                <div class="flex items-center gap-1">
                    <i class="fas fa-eye text-[10px] text-emerald-400/60"></i>
                    <span class="text-[10px] text-slate-300 font-mono">${viewCount}</span>
                </div>
            </div>

            <!-- 关键词 + AI 相关性 -->
            <div class="flex items-start justify-between gap-3">
                <div class="flex flex-wrap gap-1">
                    ${keywordTags}
                </div>
                <div class="flex items-center gap-1 cursor-pointer hover:text-cyan-400 transition-colors" onclick="event.stopPropagation(); toggleAIReason(${hotspot.id})">
                    <span class="text-[10px] text-cyan-400 font-mono">${hotspot.ai_relevance_reason ? '查看AI分析' : '暂无AI分析'}</span>
                    <i class="fas fa-chevron-down text-[9px] text-slate-500"></i>
                </div>
            </div>

            <!-- AI 相关性理由（折叠区域） -->
            <div id="ai-reason-${hotspot.id}" class="mt-2 p-2 bg-slate-900/50 border border-slate-700/30 rounded text-[10px] text-slate-300 leading-relaxed hidden">
                <span class="text-cyan-400 font-mono text-xs mr-1">▶</span> AI 相关性：${hotspot.ai_relevance_reason || '暂无'}
            </div>

            <!-- 底部：热度分数 -->
            <div class="mt-3 pt-2 border-t border-white/[0.03] flex items-center justify-between">
                <span class="text-[10px] font-mono ${heatColor}">${hotspot.heat_score}</span>
                <span class="text-[10px] text-slate-500 font-mono">热度</span>
            </div>
        `;
        container.appendChild(item);
    });
}

// 切换 AI 相关性分析理由展开/折叠
function toggleAIReason(hotspotId) {
    const el = document.getElementById(`ai-reason-${hotspotId}`);
    if (el) {
        el.classList.toggle('hidden');
    }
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

// 搜索热点 - 调用后端搜索 API（支持账号检测）
async function searchHotspots() {
    const keyword = document.getElementById('search-input').value.trim();
    const container = document.getElementById('search-results');
    container.innerHTML = '';

    if (!keyword) {
        container.innerHTML = '<div class="p-4 text-center text-slate-500 text-sm">请输入搜索关键词</div>';
        return;
    }

    // 显示加载状态
    container.innerHTML = '<div class="p-4 text-center text-slate-400 text-sm"><i class="fas fa-circle-notch fa-spin"></i> 搜索中...</div>';

    try {
        const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(keyword)}&count=20`);
        if (!res.ok) throw new Error('搜索接口不可用');

        const data = await res.json();
        const results = data.results;
        const isAccount = data.is_account;

        if (results.length === 0) {
            container.innerHTML = '<div class="p-4 text-center text-slate-500 text-sm">未找到匹配结果</div>';
            return;
        }

        // 显示搜索类型标识
        const typeLabel = isAccount
            ? '<span class="text-xs font-bold text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded">账号搜索</span>'
            : '<span class="text-xs font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded">关键词搜索</span>';

        container.innerHTML = `<div class="mb-3 flex items-center gap-2">
            ${typeLabel}
            <span class="text-xs text-slate-500">共 ${data.total} 条结果</span>
        </div>`;

        results.forEach(item => {
            const el = document.createElement('div');
            el.className = 'p-3 border border-white/[0.04] rounded-lg bg-[rgba(255,255,255,0.02)] cursor-pointer hover:bg-[rgba(255,255,255,0.04)] transition-colors hot-item';
            el.onclick = () => {
                if (item.url) {
                    window.open(item.url, '_blank');
                }
            };
            const desc = item.description ? `<div class="text-xs text-slate-400 mt-1 line-clamp-2">${item.description}</div>` : '';
            el.innerHTML = `
                <div class="flex items-center justify-between">
                    <div>
                        <div class="text-sm font-bold text-white">${item.title}</div>
                        <div class="flex items-center gap-2 mt-1">
                            <span class="text-xs text-slate-400 font-mono">${item.source}</span>
                            <span class="text-xs font-mono text-slate-500">${item.category}</span>
                        </div>
                        ${desc}
                    </div>
                    <span class="text-xs font-mono text-cyan-400">${item.heat_score}</span>
                </div>
            `;
            container.appendChild(el);
        });
    } catch (err) {
        console.error('搜索失败:', err);
        container.innerHTML = '<div class="p-4 text-center text-rose-500 text-sm">搜索失败，请稍后重试</div>';
    }
}

// ========== 监控词功能 ==========
// 监控关键词由用户自行添加，不再使用模拟数据
let monitorKeywords = [];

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

// ========== 筛选与排序逻辑 ==========
let currentFilters = {
    sort: 'heat_desc',
    category: '',
    source: '',
    sentiment: '',
    heat_min: '',
    heat_max: '',
    time_range: '',
    has_ai_summary: '',
    q: '',
    limit: 50,
};

function getFilterParams() {
    const params = new URLSearchParams();
    if (currentFilters.sort) params.append('sort', currentFilters.sort);
    if (currentFilters.category) params.append('category', currentFilters.category);
    if (currentFilters.source) params.append('source', currentFilters.source);
    if (currentFilters.sentiment) params.append('sentiment', currentFilters.sentiment);
    if (currentFilters.heat_min !== '') params.append('heat_min', currentFilters.heat_min);
    if (currentFilters.heat_max !== '') params.append('heat_max', currentFilters.heat_max);
    if (currentFilters.time_range) params.append('time_range', currentFilters.time_range);
    if (currentFilters.has_ai_summary !== '') params.append('has_ai_summary', currentFilters.has_ai_summary);
    if (currentFilters.q) params.append('q', currentFilters.q);
    params.append('limit', currentFilters.limit);
    return params.toString();
}

function updateFilterStatus() {
    const statusEl = document.getElementById('filter-status');
    const statusTextEl = document.getElementById('filter-status-text');
    if (!statusEl || !statusTextEl) return;

    const active = [];
    if (currentFilters.sort && currentFilters.sort !== 'heat_desc') active.push(`排序:${currentFilters.sort}`);
    if (currentFilters.category) active.push(`分类:${currentFilters.category}`);
    if (currentFilters.source) active.push(`来源:${currentFilters.source}`);
    if (currentFilters.sentiment) active.push(`情感:${currentFilters.sentiment}`);
    if (currentFilters.heat_min || currentFilters.heat_max) active.push(`热度:${currentFilters.heat_min || 0}-${currentFilters.heat_max || 100}`);
    if (currentFilters.time_range) active.push(`时间:${currentFilters.time_range}`);
    if (currentFilters.has_ai_summary !== '') active.push(`AI:${currentFilters.has_ai_summary === 'true' ? '已分析' : '未分析'}`);
    if (currentFilters.q) active.push(`关键词:${currentFilters.q}`);

    if (active.length > 0) {
        statusTextEl.textContent = active.join(' | ');
        statusEl.classList.remove('hidden');
    } else {
        statusEl.classList.add('hidden');
    }
}

function syncFilterUI() {
    document.getElementById('filter-sort').value = currentFilters.sort;
    document.getElementById('filter-category').value = currentFilters.category;
    document.getElementById('filter-source').value = currentFilters.source;
    document.getElementById('filter-sentiment').value = currentFilters.sentiment;
    document.getElementById('filter-heat').value = currentFilters.heat_min ? (currentFilters.heat_min + ',' + (currentFilters.heat_max || '100')) : '';
    document.getElementById('filter-time').value = currentFilters.time_range;
    document.getElementById('filter-ai').value = currentFilters.has_ai_summary;
    document.getElementById('filter-keyword').value = currentFilters.q;
    updateFilterStatus();
}

function applyFilters() {
    currentFilters.sort = document.getElementById('filter-sort').value;
    currentFilters.category = document.getElementById('filter-category').value;
    currentFilters.source = document.getElementById('filter-source').value;
    currentFilters.sentiment = document.getElementById('filter-sentiment').value;

    const heatVal = document.getElementById('filter-heat').value;
    if (heatVal) {
        const parts = heatVal.split(',');
        currentFilters.heat_min = parts[0];
        currentFilters.heat_max = parts[1];
    } else {
        currentFilters.heat_min = '';
        currentFilters.heat_max = '';
    }

    currentFilters.time_range = document.getElementById('filter-time').value;
    currentFilters.has_ai_summary = document.getElementById('filter-ai').value;
    currentFilters.q = document.getElementById('filter-keyword').value.trim();

    updateFilterStatus();
    loadDashboard();
}

function resetFilters() {
    currentFilters = {
        sort: 'heat_desc',
        category: '',
        source: '',
        sentiment: '',
        heat_min: '',
        heat_max: '',
        time_range: '',
        has_ai_summary: '',
        q: '',
        limit: 50,
    };
    syncFilterUI();
    loadDashboard();
}

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    // 插入筛选栏 HTML（第一部分：排序、分类、来源）
    const mainPage = document.getElementById('main-page');
    const filterBarPart1 = `
    <div id="filter-bar" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
        <div class="rounded-xl border border-white/[0.06] bg-[rgba(17,17,26,0.6)] backdrop-blur-sm p-5">
            <div class="flex flex-wrap items-center gap-3 mb-3">
                <div class="flex items-center gap-2">
                    <label class="text-[10px] text-slate-500 uppercase tracking-wider font-medium">排序</label>
                    <select id="filter-sort" class="bg-slate-900/50 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-cyan-500 transition-all">
                        <option value="heat_desc">热度降序</option>
                        <option value="heat_asc">热度升序</option>
                        <option value="time_desc">时间降序</option>
                        <option value="time_asc">时间升序</option>
                        <option value="sentiment_desc">情感正面优先</option>
                        <option value="sentiment_asc">情感负面优先</option>
                        <option value="comprehensive">综合排序</option>
                        <option value="source">来源分组</option>
                        <option value="title_len">标题长度</option>
                    </select>
                </div>
                <div class="flex items-center gap-2">
                    <label class="text-[10px] text-slate-500 uppercase tracking-wider font-medium">分类</label>
                    <select id="filter-category" class="bg-slate-900/50 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-cyan-500 transition-all">
                        <option value="">全部</option>
                        <option value="科技">科技</option>
                        <option value="娱乐">娱乐</option>
                        <option value="体育">体育</option>
                        <option value="财经">财经</option>
                        <option value="社会">社会</option>
                        <option value="健康">健康</option>
                        <option value="教育">教育</option>
                        <option value="旅游">旅游</option>
                    </select>
                </div>
                <div class="flex items-center gap-2">
                    <label class="text-[10px] text-slate-500 uppercase tracking-wider font-medium">来源</label>
                    <select id="filter-source" class="bg-slate-900/50 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-cyan-500 transition-all">
                        <option value="">全部</option>
                        <option value="微博">微博</option>
                        <option value="B站">B站</option>
                        <option value="知乎">知乎</option>
                        <option value="GitHub Trending">GitHub Trending</option>
                        <option value="百度热搜">百度热搜</option>
                        <option value="百度搜索">百度搜索</option>
                        <option value="Bing搜索">Bing搜索</option>
                        <option value="微博账号">微博账号</option>
                        <option value="B站账号">B站账号</option>
                        <option value="知乎账号">知乎账号</option>
                    </select>
                </div>
            </div>
    `;
    mainPage.insertAdjacentHTML('afterbegin', filterBarPart1);

    // 插入筛选栏 HTML（第二部分：情感、热度、时间、AI、关键词、按钮）
    const filterContainer = mainPage.querySelector('#filter-bar > div');
    const filterBarPart2 = `
                <div class="flex flex-wrap items-center gap-3">
                    <div class="flex items-center gap-2">
                        <label class="text-[10px] text-slate-500 uppercase tracking-wider font-medium">情感</label>
                        <select id="filter-sentiment" class="bg-slate-900/50 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-cyan-500 transition-all">
                            <option value="">全部</option>
                            <option value="positive">正面</option>
                            <option value="neutral">中性</option>
                            <option value="negative">负面</option>
                            <option value="unanalyzed">未分析</option>
                        </select>
                    </div>
                    <div class="flex items-center gap-2">
                        <label class="text-[10px] text-slate-500 uppercase tracking-wider font-medium">热度</label>
                        <select id="filter-heat" class="bg-slate-900/50 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-cyan-500 transition-all">
                            <option value="">全部</option>
                            <option value="80,100">高热度 (80-100)</option>
                            <option value="50,79">中热度 (50-79)</option>
                            <option value="0,49">低热度 (0-49)</option>
                        </select>
                    </div>
                    <div class="flex items-center gap-2">
                        <label class="text-[10px] text-slate-500 uppercase tracking-wider font-medium">时间</label>
                        <select id="filter-time" class="bg-slate-900/50 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-cyan-500 transition-all">
                            <option value="">全部</option>
                            <option value="today">今日</option>
                            <option value="3days">近3天</option>
                            <option value="7days">近7天</option>
                        </select>
                    </div>
                    <div class="flex items-center gap-2">
                        <label class="text-[10px] text-slate-500 uppercase tracking-wider font-medium">AI摘要</label>
                        <select id="filter-ai" class="bg-slate-900/50 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-cyan-500 transition-all">
                            <option value="">全部</option>
                            <option value="true">已分析</option>
                            <option value="false">未分析</option>
                        </select>
                    </div>
                    <div class="flex-1 flex items-center gap-2">
                        <label class="text-[10px] text-slate-500 uppercase tracking-wider font-medium hidden sm:block">关键词</label>
                        <input type="text" id="filter-keyword" placeholder="搜索标题..." class="flex-1 bg-slate-900/50 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 transition-all">
                    </div>
                    <div class="flex items-center gap-2">
                        <button onclick="applyFilters()" class="bg-gradient-to-r from-cyan-500 to-blue-600 text-white px-4 py-2 rounded-lg text-xs font-semibold transition-all hover:shadow-lg hover:shadow-cyan-500/30">
                            应用筛选
                        </button>
                        <button onclick="resetFilters()" class="bg-slate-800/50 border border-white/[0.1] text-slate-400 px-4 py-2 rounded-lg text-xs font-medium transition-all hover:bg-slate-800 hover:text-white">
                            重置
                        </button>
                    </div>
                </div>
                <div id="filter-status" class="mt-3 flex items-center gap-2 text-xs text-slate-500 hidden">
                    <span class="font-mono">当前筛选：</span>
                    <span id="filter-status-text"></span>
                </div>
            </div>
        </div>
    `;
    filterContainer.insertAdjacentHTML('beforeend', filterBarPart2);

    syncFilterUI();
    loadDashboard();
});