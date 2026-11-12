import random
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional


class SourceService:
    """
    信息源服务 - 管理多个数据信息源的配置和模拟抓取
    """

    PREDEFINED_SOURCES = [
        {
            "name": "微博",
            "type": "social",
            "description": "国内热点传播主阵地，实时性强",
            "enabled": True,
            "priority": 1,
            "fetch_interval": 15,
            "url": "https://weibo.com",
        },
        {
            "name": "B站",
            "type": "video",
            "description": "国内科技类视频丰富，年轻用户集中",
            "enabled": True,
            "priority": 1,
            "fetch_interval": 30,
            "url": "https://bilibili.com",
        },
        {
            "name": "HackerNews",
            "type": "community",
            "description": "技术深度高，程序员必看",
            "enabled": True,
            "priority": 2,
            "fetch_interval": 60,
            "url": "https://news.ycombinator.com",
        },
        {
            "name": "Bing",
            "type": "search",
            "description": "覆盖面广，中英文兼顾",
            "enabled": True,
            "priority": 3,
            "fetch_interval": 120,
            "url": "https://bing.com",
        },
        {
            "name": "Google",
            "type": "search",
            "description": "全球最大搜索引擎",
            "enabled": True,
            "priority": 3,
            "fetch_interval": 120,
            "url": "https://google.com",
        },
        {
            "name": "DuckDuckGo",
            "type": "search",
            "description": "隐私友好，不需要 API 密钥",
            "enabled": False,
            "priority": 4,
            "fetch_interval": 180,
            "url": "https://duckduckgo.com",
        },
        {
            "name": "搜狗",
            "type": "search",
            "description": "微信公众号内容独家",
            "enabled": True,
            "priority": 3,
            "fetch_interval": 120,
            "url": "https://sogou.com",
        },
        {
            "name": "微信",
            "type": "social",
            "description": "朋友圈/公众号，国内热点传播阵地",
            "enabled": False,
            "priority": 2,
            "fetch_interval": 60,
            "url": "https://weixin.qq.com",
        },
    ]

    SOURCE_TOPICS = {
        "微博": [
            "#人工智能大模型新突破#",
            "#电动车补贴政策调整#",
            "#春节旅游预订火爆#",
            "#新冠疫情最新动态#",
            "#股市波动与投资建议#",
            "#电影春节档票房#",
            "#冬季流感高发预警#",
            "#元宇宙概念降温#",
        ],
        "B站": [
            "AI 绘画工具实测对比",
            "新能源汽车拆解评测",
            "程序员职场生存指南",
            "冬季流感防护全攻略",
            "半导体产业链深度解析",
            "春节档电影提前看",
            "元宇宙虚拟偶像出道",
            "双十一购物攻略合集",
        ],
        "HackerNews": [
            "New LLM architecture shows promising results",
            "Open source alternative to proprietary AI",
            "Programming language trends 2024",
            "Cybersecurity vulnerabilities in IoT",
            "Quantum computing breakthrough",
            "Web3 vs traditional web architecture",
            "Developer tools productivity survey",
            "Cloud cost optimization strategies",
        ],
        "Bing": [
            "人工智能发展现状",
            "电动车市场分析",
            "春节旅游趋势",
            "健康养生知识",
            "投资理财建议",
            "科技产品评测",
            "娱乐八卦新闻",
            "社会热点事件",
        ],
        "Google": [
            "AI technology trends",
            "Electric vehicle market",
            "Global health updates",
            "Financial market analysis",
            "Technology innovation",
            "Entertainment industry",
            "Social issues",
            "Climate change",
        ],
        "DuckDuckGo": [
            "隐私保护浏览器",
            "去中心化搜索引擎",
            "匿名通讯工具",
            "数据安全最佳实践",
            "开源隐私项目",
            "防追踪技术",
            "加密通讯应用",
            "数字足迹管理",
        ],
        "搜狗": [
            "微信公众号热文榜",
            "中文搜索趋势报告",
            "微信生态营销案例",
            "公众号运营技巧",
            "微信小程序开发",
            "社交媒体传播分析",
            "中文内容创作指南",
            "微信支付应用场景",
        ],
        "微信": [
            "朋友圈热点转发",
            "公众号原创文章",
            "微信群讨论话题",
            "小程序使用体验",
            "微信支付优惠活动",
            "企业微信办公技巧",
            "视频号创作分享",
            "微信生态新功能",
        ],
    }

    def __init__(self):
        self.sources: List[Dict[str, Any]] = []
        self._init_sources()

    def _init_sources(self):
        for i, src in enumerate(self.PREDEFINED_SOURCES):
            self.sources.append(
                {
                    "id": i + 1,
                    "name": src["name"],
                    "type": src["type"],
                    "description": src["description"],
                    "enabled": src["enabled"],
                    "priority": src["priority"],
                    "fetch_interval": src["fetch_interval"],
                    "url": src["url"],
                    "last_fetch": None,
                    "total_hotspots": 0,
                    "status": "active" if src["enabled"] else "inactive",
                }
            )

    def get_all_sources(self) -> List[Dict[str, Any]]:
        """获取所有信息源配置"""
        return sorted(self.sources, key=lambda x: x["priority"])

    def get_enabled_sources(self) -> List[Dict[str, Any]]:
        """获取启用的信息源"""
        return [s for s in self.sources if s["enabled"]]

    def toggle_source(self, source_id: int, enabled: bool) -> Dict[str, Any]:
        """启用/禁用信息源"""
        for source in self.sources:
            if source["id"] == source_id:
                source["enabled"] = enabled
                source["status"] = "active" if enabled else "inactive"
                return source
        return None

    def fetch_hotspots_from_source(self, source_name: str, count: int = 5) -> List[Dict[str, Any]]:
        """从指定信息源模拟抓取热点"""
        topics = self.SOURCE_TOPICS.get(source_name, [])
        if not topics:
            return []

        hotspots = []
        selected = random.sample(topics, min(count, len(topics)))

        for i, title in enumerate(selected):
            source_config = next(
                (s for s in self.sources if s["name"] == source_name), None
            )
            priority_boost = (6 - source_config["priority"]) * 5 if source_config else 0

            hotspots.append(
                {
                    "title": title,
                    "category": random.choice(
                        ["科技", "娱乐", "体育", "财经", "社会", "健康", "教育", "旅游"]
                    ),
                    "heat_score": round(
                        random.uniform(50, 95) + priority_boost, 1
                    ),
                    "source": source_name,
                    "url": f"https://example.com/{source_name}/{i+1}",
                    "created_at": datetime.now().isoformat(),
                    "sentiment": random.choice(
                        ["positive", "neutral", "negative"]
                    ),
                    "sentiment_score": round(random.uniform(-1, 1), 2),
                    "ai_summary": f"{title} 在 {source_name} 上引发广泛关注，讨论度持续上升。",
                }
            )

        for source in self.sources:
            if source["name"] == source_name:
                source["last_fetch"] = datetime.now().isoformat()
                source["total_hotspots"] = (
                    source.get("total_hotspots", 0) + len(hotspots)
                )
                source["status"] = "active"

        return hotspots

    def fetch_all_enabled_sources(self, per_source: int = 3) -> List[Dict[str, Any]]:
        """从所有启用的信息源抓取热点"""
        all_hotspots = []
        enabled = self.get_enabled_sources()

        for source in enabled:
            hotspots = self.fetch_hotspots_from_source(
                source["name"], count=per_source
            )
            all_hotspots.extend(hotspots)

        all_hotspots.sort(key=lambda x: x["heat_score"], reverse=True)
        return all_hotspots

    def get_source_stats(self) -> List[Dict[str, Any]]:
        """获取各信息源统计信息"""
        stats = []
        for source in self.sources:
            stats.append(
                {
                    "id": source["id"],
                    "name": source["name"],
                    "type": source["type"],
                    "enabled": source["enabled"],
                    "priority": source["priority"],
                    "status": source["status"],
                    "last_fetch": source.get("last_fetch"),
                    "total_hotspots": source.get("total_hotspots", 0),
                    "fetch_interval": source["fetch_interval"],
                }
            )
        return stats


# 单例实例
source_service = SourceService()