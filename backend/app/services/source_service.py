from datetime import datetime
from typing import List, Dict, Any, Optional
from backend.app.services.crawler_service import crawler_service


class SourceService:
    """
    信息源服务 - 管理真实数据信息源的配置和抓取
    """

    # 信息源 key 到 crawler_service 方法名的映射
    SOURCE_KEY_MAP = {
        "微博": "weibo",
        "B站": "bilibili",
        "知乎": "zhihu",
        "GitHub Trending": "github",
        "百度热搜": "baidu",
    }

    PREDEFINED_SOURCES = [
        {
            "name": "微博",
            "type": "social",
            "description": "国内热点传播主阵地，实时性强",
            "enabled": True,
            "priority": 1,
            "fetch_interval": 15,
            "url": "https://s.weibo.com/top/summary",
        },
        {
            "name": "B站",
            "type": "video",
            "description": "国内科技类视频丰富，年轻用户集中",
            "enabled": True,
            "priority": 1,
            "fetch_interval": 30,
            "url": "https://search.bilibili.com/alltopic",
        },
        {
            "name": "知乎",
            "type": "community",
            "description": "深度问答社区，高质量讨论",
            "enabled": True,
            "priority": 2,
            "fetch_interval": 60,
            "url": "https://www.zhihu.com/hot",
        },
        {
            "name": "GitHub Trending",
            "type": "tech",
            "description": "全球技术热门项目趋势",
            "enabled": True,
            "priority": 2,
            "fetch_interval": 120,
            "url": "https://github.com/trending",
        },
        {
            "name": "百度热搜",
            "type": "search",
            "description": "大众搜索实时热点",
            "enabled": True,
            "priority": 3,
            "fetch_interval": 120,
            "url": "https://top.baidu.com/board?tab=realtime",
        },
    ]

    def __init__(self):
        self.sources: List[Dict[str, Any]] = []
        for i, src in enumerate(self.PREDEFINED_SOURCES):
            self.sources.append({
                "id": i + 1,
                **src,
                "last_fetch": None,
                "total_hotspots": 0,
                "status": "inactive",
            })

    def get_all_sources(self) -> List[Dict[str, Any]]:
        """获取所有信息源配置"""
        return self.sources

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

    def fetch_hotspots_from_source(self, source_name: str, count: int = 20) -> List[Dict[str, Any]]:
        """从指定信息源抓取真实热点"""
        source_key = self.SOURCE_KEY_MAP.get(source_name)
        if not source_key:
            print(f"[SourceService] 不支持的信息源: {source_name}")
            return []

        hotspots = crawler_service.fetch_from_source(source_key, count=count)

        for source in self.sources:
            if source["name"] == source_name:
                source["last_fetch"] = datetime.now().isoformat()
                source["total_hotspots"] = source.get("total_hotspots", 0) + len(hotspots)
                source["status"] = "active" if hotspots else "error"

        return hotspots

    def fetch_all_enabled_sources(self, per_source: int = 10) -> List[Dict[str, Any]]:
        """从所有启用的信息源抓取真实热点"""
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
            stats.append({
                "id": source["id"],
                "name": source["name"],
                "type": source["type"],
                "enabled": source["enabled"],
                "priority": source["priority"],
                "status": source["status"],
                "last_fetch": source.get("last_fetch"),
                "total_hotspots": source.get("total_hotspots", 0),
                "fetch_interval": source["fetch_interval"],
            })
        return stats


# 单例实例
source_service = SourceService()