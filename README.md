# AI 热点话题监测看板 (AI Hotspot Radar Dashboard)

一个基于 OpenRouter AI 的热点话题监测与分析系统，实现实时热点监测、AI 情感分析、热度趋势可视化与每日 AI 洞察报告生成。

## 📋 项目概述

- **前端**：HTML5 + Tailwind CSS + Vanilla JS + Chart.js（玻璃拟态 UI，深色主题）
- **后端**：Python + FastAPI（轻量级 REST API，支持 CORS 跨域）
- **AI 服务**：OpenRouter（支持多模型，无 API Key 时自动降级为模拟数据）
- **数据源**：真实网页爬虫（微博热搜、B站热搜、知乎热榜、GitHub Trending、百度热搜）

## 🚀 快速开始

### 1. 环境准备
```bash
# 克隆项目
cd e:\zhy_aihotspot_project

# 安装 Python 依赖
pip install -r requirements.txt
```

### 2. 配置环境变量
复制 `.env.example` 为 `.env` 并填入你的 OpenRouter API Key：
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
**前端必须通过 HTTP 服务器访问，不能直接用 `file://` 协议打开 `index.html`，否则会出现 CORS 问题和离线模式。**

```bash
# 从 frontend 目录启动静态服务器
cd e:\zhy_aihotspot_project\frontend
python -m http.server 8080
```

然后在浏览器中打开：
```
http://localhost:8080/index.html
```

### 5. 访问地址
| 服务 | 地址 | 说明 |
|------|------|------|
| 前端页面 | `http://localhost:8080/index.html` | 必须通过 HTTP 访问，不可 `file://` |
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
│           ├── data_service.py       # 数据服务 (热点/趋势/分类统计)
│           ├── openrouter.py         # OpenRouter AI 服务
│           └── source_service.py     # 信息源管理服务
│
└── frontend\
    ├── index.html            # 前端主页面 (HotPulse 暗黑玻璃拟态 UI)
    ├── css\
    │   └── style.css         # 自定义样式 (玻璃拟态、Bento 卡片、动画)
    └── js\
        └── app.js            # 前端逻辑 (API 调用、Chart.js 图表、监控关键词管理)
```

## 🔌 API 接口列表

| 接口 | 方法 | 路径 | 说明 |
|------|------|------|------|
| 根路径 | GET | `/` | 欢迎信息 |
| 健康检查 | GET | `/health` | 服务状态 |
| 获取热点 | GET | `/api/hotspots` | 获取所有热点话题 |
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

## ✨ 主要功能

1. **热点雷达**：显示实时热点话题列表，含标题、分类、热度得分、数据来源、情感标签
2. **热度趋势图**：Chart.js 折线图，展示过去 7 天热度变化
3. **分类分布**：环形图展示各分类话题数量
4. **AI 情感分析**：调用 OpenRouter 分析情感倾向、摘要、关键词、趋势预测
5. **每日 AI 洞察报告**：生成 Markdown 格式的每日报告
6. **信息源管理**：启用/禁用数据源，查看抓取状态与统计
7. **监控关键词管理**：添加/启用-禁用/删除监控关键词，前端卡片式管理界面
8. **模拟降级**：无 API Key 时自动使用模拟数据，系统仍可正常运行

## 🧪 测试

```bash
# 综合 API 测试 (启动服务 + 测试所有端点)
python test_api.py

# 端点详细测试 (需服务已启动)
python test_endpoints.py
```

## 📅 下一步计划 (Agent Skills)

- 热点自动抓取 (接入社交媒体/新闻 API)
- 定时报告推送 (邮件/钉钉/企业微信)
- 负面舆情预警
- 内容创作建议
- 多平台数据聚合
- 情感趋势预测

## 📄 许可证

本项目仅供学习与交流使用。