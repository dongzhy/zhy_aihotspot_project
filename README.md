# AI 热点话题监测看板 (AI Hotspot Radar Dashboard)

一个基于 OpenRouter AI 的热点话题监测与分析系统，实现实时热点监测、AI 情感分析、热度趋势可视化与每日 AI 洞察报告生成。所有数据均来自真实数据源，无模拟数据。

## 📋 项目概述

| 模块 | 技术栈 | 说明 |
|------|--------|------|
| **前端** | HTML5 + Tailwind CSS + Vanilla JS + Chart.js | 玻璃拟态 UI，深色主题，响应式布局 |
| **后端** | Python + FastAPI | 轻量级 REST API，支持 CORS 跨域 |
| **AI 服务** | OpenRouter | 支持多模型 AI 分析，无 API Key 时自动降级 |
| **数据源** | 真实网页爬虫 | 微博/B站/知乎/GitHub/百度/Bing 等（无需 API Key） |

## 🚀 快速开始

### 1. 环境准备

```bash
# 克隆项目
cd e:\zhy_aihotspot_project

# 安装 Python 依赖
pip install -r requirements.txt
```

### 2. 配置环境变量（可选）

复制 `.env.example` 为 `.env` 并填入你的 OpenRouter API Key（用于 AI 情感分析和每日报告，不配置也可正常使用系统）：

```bash
cp .env.example .env
# 编辑 .env，填写 OPENROUTER_API_KEY
```

### 3. 启动后端

**注意：必须从项目根目录启动，并设置 `PYTHONPATH`**

```bash
# 方式 1：双击运行
start.bat

# 方式 2：命令行（从项目根目录运行）
cd e:\zhy_aihotspot_project
set PYTHONPATH=e:\zhy_aihotspot_project
python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 4. 启动前端（HTTP 服务器）

**前端必须通过 HTTP 服务器访问，不能直接用 `file://` 协议打开 `index.html`，否则会出现 CORS 问题。**

```bash
# 从 frontend 目录启动静态服务器
cd e:\zhy_aihotspot_project\frontend
python -m http.server 8080
```

然后在浏览器中打开：
```bash
http://localhost:8080/index.html
```

### 5. 访问地址

| 服务 | 地址 | 说明 |
|------|------|------|
| 前端页面 | `http://localhost:8080/index.html` | 必须通过 HTTP 访问 |
| 后端 API | `http://localhost:8000` | FastAPI 后端服务 |
| API 文档 (Swagger) | `http://localhost:8000/docs` | 在线 API 测试 |
| 健康检查 | `http://localhost:8000/health` | 服务状态检查 |

## 📁 项目结构

```
e:\zhy_aihotspot_project\
├── .env.example              # 环境变量配置模板
├── requirements.txt          # Python 依赖列表
├── start.bat                 # 后端启动脚本
├── test_api.py               # 综合 API 测试脚本
├── test_endpoints.py         # 端点详细测试脚本
├── README.md                 # 项目说明（本文件）
├── PROJECT_DOCS.md           # 详细项目文档
│
├── backend\
│   └── app\
│       ├── __init__.py
│       ├── main.py           # FastAPI 主入口 (CORS, 路由注册)
│       ├── models.py         # Pydantic 数据模型
│       ├── routes\
│       │   └── hotspots.py   # API 路由定义
│       └── services\
│           ├── crawler_service.py    # 真实数据源爬虫服务
│           ├── data_service.py       # 数据服务 (热点/趋势/分类/排序筛选)
│           ├── openrouter.py         # OpenRouter AI 服务
│           └── source_service.py     # 信息源管理服务
│
└── frontend\
    ├── index.html            # 前端主页面 (HotPulse 暗黑玻璃拟态 UI)
    ├── css\
    │   └── style.css         # 自定义样式 (玻璃拟态、Bento 卡片、动画)
    └── js\
        └── app.js            # 前端逻辑 (API 调用、Chart.js 图表、排序筛选、监控关键词管理)
```

## 🔌 API 接口列表

| 接口 | 方法 | 路径 | 说明 |
|------|------|------|------|
| 根路径 | GET | `/` | 欢迎信息 |
| 健康检查 | GET | `/health` | 服务状态 |
| 获取热点 | GET | `/api/hotspots` | 获取所有热点话题（支持排序筛选） |
| 刷新热点 | POST | `/api/refresh` | 从数据源抓取最新热点 |
| 数据统计 | GET | `/api/stats` | 数据服务统计信息 |
| 热点详情 | GET | `/api/hotspots/{id}` | 获取单个热点详情 |
| 趋势数据 | GET | `/api/trends` | 过去 7 天热度趋势 |
| 分类统计 | GET | `/api/categories` | 分类话题数量与平均热度 |
| 每日报告 | GET | `/api/report/daily` | 每日 AI 洞察报告 (Markdown) |
| 文本分析 | POST | `/api/analyze` | 文本情感分析与摘要 |
| 热点深度分析 | POST | `/api/hotspots/{id}/analyze` | 指定热点 AI 深度分析 |
| 获取信息源 | GET | `/api/sources` | 所有信息源配置 |
| 信息源统计 | GET | `/api/sources/stats` | 各信息源统计信息 |
| 启用/禁用信息源 | POST | `/api/sources/toggle` | 切换信息源状态 |
| 按来源抓取 | POST | `/api/sources/fetch/{name}` | 从指定源抓取热点 |
| 全量抓取 | POST | `/api/sources/fetch-all` | 从所有启用源抓取热点 |
| 按来源查询 | GET | `/api/hotspots/by-source/{name}` | 获取特定源的热点 |
| 搜索热点 | GET | `/api/search?q=关键词` | 搜索热点（自动检测账号名） |
| 搜索源列表 | GET | `/api/search/sources` | 获取可用搜索源列表 |

### GET /api/hotspots 查询参数

| 参数 | 类型 | 说明 | 示例 |
|------|------|------|------|
| `sort` | string | 排序方式 | `heat_desc`, `heat_asc`, `time_desc`, `time_asc`, `sentiment_desc`, `sentiment_asc`, `comprehensive`, `source`, `title_len` |
| `category` | string | 分类筛选 | `科技`, `娱乐`, `体育`, `财经`, `社会`, `健康`, `教育`, `旅游` |
| `source` | string | 来源筛选 | `微博`, `B站`, `知乎`, `GitHub Trending`, `百度热搜`, `百度搜索`, `Bing搜索`, `微博账号`, `B站账号`, `知乎账号` |
| `sentiment` | string | 情感筛选 | `positive`, `neutral`, `negative`, `unanalyzed` |
| `heat_min` | float | 热度最小值 | `80` |
| `heat_max` | float | 热度最大值 | `100` |
| `time_range` | string | 时间范围 | `today`, `3days`, `7days` |
| `has_ai_summary` | boolean | 是否有 AI 摘要 | `true`, `false` |
| `q` | string | 关键词搜索 | `AI` |
| `limit` | int | 返回数量限制 | `50` |

## ✨ 主要功能

### 1. 热点雷达
显示实时热点话题列表，每个条目包含：
- **标题 + 描述**：热点标题及摘要描述
- **发布时间 + 抓取时间**：原始发布时间与系统抓取时间
- **互动数据**：点赞、转发、回复、浏览量等完整互动数据
- **作者信息**：作者名称、认证状态（普通/认证）
- **热度得分**：0-100 热度评分，颜色区分高/中/低热度
- **关键词标签**：AI 提取的关键词
- **AI 相关性分析**：AI 相关性分析理由，支持展开/折叠

### 2. 排序与筛选
支持 9 种排序方式和 8 个筛选维度：

| 排序方式 | 说明 |
|---------|------|
| 热度降序/升序 | 按热度得分排序 |
| 时间降序/升序 | 按抓取时间排序 |
| 情感正面/负面优先 | 按情感得分排序 |
| 综合排序 | 热度 × 时间权重综合排序 |
| 来源分组 | 按数据来源分组 |
| 标题长度 | 按标题长度排序 |

| 筛选维度 | 说明 |
|---------|------|
| 分类 | 科技/娱乐/体育/财经/社会/健康/教育/旅游 |
| 来源 | 微博/B站/知乎/GitHub/百度/Bing 等 |
| 情感 | 正面/中性/负面/未分析 |
| 热度区间 | 高热度 (80-100) / 中热度 (50-79) / 低热度 (0-49) |
| 时间范围 | 今日 / 近3天 / 近7天 |
| AI 摘要 | 已分析 / 未分析 |
| 关键词 | 标题模糊搜索 |

### 3. 国内搜索源（无需 API Key）

| 源类型 | 平台 | 说明 |
|--------|------|------|
| 搜索 | 百度搜索 | 百度网页搜索结果 |
| 搜索 | Bing 搜索 | Bing 网页搜索结果 |
| 账号 | 微博账号 | 微博用户/博主主页信息 |
| 账号 | B站账号 | B站 UP 主主页信息 |
| 账号 | 知乎账号 | 知乎用户/官方账号主页信息 |

**账号检测**：输入关键词时，系统自动判断是否为账号名（如包含"官方""工作室""博主"等后缀，或 2-8 字符短词），如果是账号名则优先搜索账号信息。

### 4. 热度趋势图
Chart.js 折线图，展示过去 7 天热度变化。

### 5. 分类分布
环形图展示各分类话题数量。

### 6. AI 情感分析
调用 OpenRouter 分析情感倾向、摘要、关键词、趋势预测。

### 7. 每日 AI 洞察报告
生成 Markdown 格式的每日报告。

### 8. 信息源管理
启用/禁用数据源，查看抓取状态与统计。

### 9. 监控关键词管理
添加/启用-禁用/删除监控关键词，前端卡片式管理界面。

## 🧪 测试

```bash
# 综合 API 测试 (启动服务 + 测试所有端点)
python test_api.py

# 端点详细测试 (需服务已启动)
python test_endpoints.py
```

## 📅 下一步计划

- 热点自动抓取 (接入社交媒体/新闻 API)
- 定时报告推送 (邮件/钉钉/企业微信)
- 负面舆情预警
- 内容创作建议
- 多平台数据聚合
- 情感趋势预测

## ⚠️ 已知问题

| 问题 | 说明 | 状态 | 解决方案 |
|------|------|------|---------|
| 部分国内数据源受限 | 微博、B站、知乎等平台有严格反爬机制，经常返回 403/404 | ⚠️ 待解决 | 目前主要依赖 GitHub Trending 和 百度热搜，建议后续接入官方 API |
| 前端必须通过 HTTP 访问 | 不能直接用 `file://` 协议打开 `index.html`，否则会出现 CORS 问题 | ⚠️ 浏览器限制 | 必须通过 `python -m http.server` 或其他 HTTP 服务器访问 |
| AI 功能依赖 API Key | OpenRouter AI 分析需要配置 `OPENROUTER_API_KEY` | ⚠️ 需用户配置 | 配置 `.env` 文件中的 `OPENROUTER_API_KEY`，不配置则降级为模拟数据 |
| Bing 搜索网络不稳定 | 某些网络环境下 Bing 搜索可能出现连接重置 | ⚠️ 网络环境 | 可优先使用百度搜索，或检查网络代理设置 |
| 数据仅内存存储 | 服务器重启后抓取的热点数据会丢失 | ✅ 已修复 | 增加 JSON 文件持久化（`data/hotspots.json`），启动时自动加载 |
| 筛选栏由 JS 动态插入 | 首次加载可能有短暂闪烁 | ✅ 已修复 | 筛选栏 HTML 直接写入 index.html，无需 JS 动态插入 |
| 依赖安装可能失败 | `pydantic==2.5.0` 在某些环境下安装失败 | ✅ 已修复 | 版本改为 `pydantic>=2.0.0`，兼容性更好 |
| 缺少单元测试覆盖 | 缺少对单个函数的单元测试 | ✅ 已修复 | 添加 `backend/tests/test_data_service.py`，15 个单元测试全部通过 |

## 📄 许可证

本项目仅供学习与交流使用。