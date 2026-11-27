"""
真实数据源爬虫服务
支持无需 API 密钥的公开数据源抓取
"""

import random
import re
import time
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional

import requests
from bs4 import BeautifulSoup


class CrawlerService:
    """
    真实数据源爬虫服务
    支持以下无需 API 密钥的公开数据源：
    - 微博热搜榜
    - B站热搜
    - 知乎热榜
    - GitHub Trending
    - 百度热搜
    """

    HEADERS = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "Connection": "keep-alive",
    }

    DATA_SOURCES = {
        "weibo": {"name": "微博", "url": "https://s.weibo.com/top/summary", "type": "social", "enabled": True, "priority": 1},
        "bilibili": {"name": "B站", "url": "https://search.bilibili.com/alltopic", "type": "video", "enabled": True, "priority": 1},
        "zhihu": {"name": "知乎", "url": "https://www.zhihu.com/hot", "type": "community", "enabled": True, "priority": 2},
        "github": {"name": "GitHub Trending", "url": "https://github.com/trending", "type": "tech", "enabled": True, "priority": 2},
        "baidu": {"name": "百度热搜", "url": "https://top.baidu.com/board?tab=realtime", "type": "search", "enabled": True, "priority": 3},
    }

    CATEGORY_KEYWORDS = {
        "科技": ["AI", "人工智能", "芯片", "手机", "电脑", "软件", "互联网", "技术", "编程", "开发", "GitHub", "算法", "大模型", "半导体"],
        "娱乐": ["电影", "电视剧", "明星", "综艺", "音乐", "演唱会", "游戏", "动漫", "票房", "星座"],
        "体育": ["足球", "篮球", "奥运", "世界杯", "体育", "比赛", "运动员", "冠军", "NBA", "中超"],
        "财经": ["股市", "股票", "基金", "理财", "经济", "财经", "公司", "上市", "融资", "创业", "电商", "支付"],
        "社会": ["社会", "事件", "新闻", "热点", "讨论", "舆论", "民生", "政策"],
        "健康": ["健康", "医疗", "疾病", "疫苗", "流感", "养生", "医生", "医院", "健康码"],
        "教育": ["教育", "学校", "大学", "高考", "考研", "学生", "教师", "课程", "学习"],
        "旅游": ["旅游", "景点", "酒店", "机票", "出行", "春节", "假期", "旅行"],
    }

    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update(self.HEADERS)
        self.last_fetch: Dict[str, datetime] = {}

    def _categorize(self, title: str) -> str:
        title_lower = title.lower()
        for category, keywords in self.CATEGORY_KEYWORDS.items():
            for kw in keywords:
                if kw.lower() in title_lower:
                    return category
        return "社会"

    def _calc_heat_score(self, rank: int, total: int) -> float:
        if total == 0:
            return 50.0
        score = 100 - (rank / total) * 80
        return round(max(score, 10.0), 1)

    def _safe_request(self, url: str, timeout: int = 10) -> Optional[str]:
        try:
            response = self.session.get(url, timeout=timeout)
            response.raise_for_status()
            response.encoding = response.apparent_encoding
            return response.text
        except Exception as e:
            print(f"[Crawler] 请求失败 {url}: {e}")
            return None

    def fetch_weibo_hot(self, count: int = 20) -> List[Dict[str, Any]]:
        html = self._safe_request(self.DATA_SOURCES["weibo"]["url"])
        if not html:
            return []
        try:
            soup = BeautifulSoup(html, "lxml")
            hotspots = []
            items = soup.select("td.td-02 a")
            if not items:
                items = soup.find_all("a", href=re.compile(r"/weibo/q/%23"))
            for i, item in enumerate(items[:count]):
                title = item.get_text(strip=True)
                if not title or title in ["数字", "热搜"]:
                    continue
                url = item.get("href", "")
                if url and not url.startswith("http"):
                    url = "https://s.weibo.com" + url
                hotspots.append({
                    "title": title,
                    "category": self._categorize(title),
                    "heat_score": self._calc_heat_score(i + 1, count),
                    "source": "微博",
                    "url": url,
                    "created_at": datetime.now().isoformat(),
                    "sentiment": None,
                    "sentiment_score": None,
                    "ai_summary": None,
                })
            return hotspots
        except Exception as e:
            print(f"[Crawler] 微博解析失败: {e}")
            return []

    def fetch_bilibili_hot(self, count: int = 20) -> List[Dict[str, Any]]:
        html = self._safe_request(self.DATA_SOURCES["bilibili"]["url"])
        if not html:
            return []
        try:
            soup = BeautifulSoup(html, "lxml")
            hotspots = []
            items = soup.select(".all-topics__item") or soup.select(".topic-item") or soup.find_all("a", class_=re.compile("topic"))
            for i, item in enumerate(items[:count]):
                title = item.get_text(strip=True)
                if not title:
                    continue
                url = item.get("href", "")
                if url and not url.startswith("http"):
                    url = "https://search.bilibili.com" + url
                hotspots.append({
                    "title": title,
                    "category": self._categorize(title),
                    "heat_score": self._calc_heat_score(i + 1, count),
                    "source": "B站",
                    "url": url,
                    "created_at": datetime.now().isoformat(),
                    "sentiment": None,
                    "sentiment_score": None,
                    "ai_summary": None,
                })
            return hotspots
        except Exception as e:
            print(f"[Crawler] B站解析失败: {e}")
            return []

    def fetch_zhihu_hot(self, count: int = 20) -> List[Dict[str, Any]]:
        html = self._safe_request(self.DATA_SOURCES["zhihu"]["url"])
        if not html:
            return []
        try:
            soup = BeautifulSoup(html, "lxml")
            hotspots = []
            items = soup.select(".HotList-item") or soup.find_all("div", class_=re.compile("HotItem"))
            for i, item in enumerate(items[:count]):
                title_elem = item.select_one("h3, h2, .HotList-item-title, .HotItem-title")
                if not title_elem:
                    title = item.get_text(strip=True)[:100]
                else:
                    title = title_elem.get_text(strip=True)
                if not title:
                    continue
                url = ""
                link = item.find("a")
                if link and link.get("href"):
                    url = link["href"]
                    if url and not url.startswith("http"):
                        url = "https://www.zhihu.com" + url
                hotspots.append({
                    "title": title,
                    "category": self._categorize(title),
                    "heat_score": self._calc_heat_score(i + 1, count),
                    "source": "知乎",
                    "url": url,
                    "created_at": datetime.now().isoformat(),
                    "sentiment": None,
                    "sentiment_score": None,
                    "ai_summary": None,
                })
            return hotspots
        except Exception as e:
            print(f"[Crawler] 知乎解析失败: {e}")
            return []

    def fetch_github_trending(self, count: int = 20) -> List[Dict[str, Any]]:
        html = self._safe_request(self.DATA_SOURCES["github"]["url"])
        if not html:
            return []
        try:
            soup = BeautifulSoup(html, "lxml")
            hotspots = []
            items = soup.select("article.Box-row")
            for i, item in enumerate(items[:count]):
                title_elem = item.select_one("h2 a, h1 a")
                if not title_elem:
                    continue
                title = title_elem.get_text(strip=True).replace("\n", " ").strip()
                if not title:
                    continue
                url = title_elem.get("href", "")
                if url and not url.startswith("http"):
                    url = "https://github.com" + url
                desc_elem = item.select_one("p")
                description = desc_elem.get_text(strip=True) if desc_elem else ""
                hotspots.append({
                    "title": title + (f" - {description}" if description else ""),
                    "category": "科技",
                    "heat_score": self._calc_heat_score(i + 1, count),
                    "source": "GitHub Trending",
                    "url": url,
                    "created_at": datetime.now().isoformat(),
                    "sentiment": None,
                    "sentiment_score": None,
                    "ai_summary": None,
                })
            return hotspots
        except Exception as e:
            print(f"[Crawler] GitHub解析失败: {e}")
            return []

    def fetch_baidu_hot(self, count: int = 20) -> List[Dict[str, Any]]:
        html = self._safe_request(self.DATA_SOURCES["baidu"]["url"])
        if not html:
            return []
        try:
            soup = BeautifulSoup(html, "lxml")
            hotspots = []
            items = soup.select(".category-wrap_iQLoo") or soup.find_all("div", class_=re.compile("hot-dow"))
            for i, item in enumerate(items[:count]):
                title_elem = item.select_one(".content_c3YWt") or item.find("a")
                if not title_elem:
                    continue
                title = title_elem.get_text(strip=True)
                if not title:
                    continue
                url = title_elem.get("href", "") if title_elem.name == "a" else ""
                if url and not url.startswith("http"):
                    url = "https://top.baidu.com" + url
                hotspots.append({
                    "title": title,
                    "category": self._categorize(title),
                    "heat_score": self._calc_heat_score(i + 1, count),
                    "source": "百度热搜",
                    "url": url,
                    "created_at": datetime.now().isoformat(),
                    "sentiment": None,
                    "sentiment_score": None,
                    "ai_summary": None,
                })
            return hotspots
        except Exception as e:
            print(f"[Crawler] 百度解析失败: {e}")
            return []

    def fetch_from_source(self, source_key: str, count: int = 20) -> List[Dict[str, Any]]:
        fetch_methods = {
            "weibo": self.fetch_weibo_hot,
            "bilibili": self.fetch_bilibili_hot,
            "zhihu": self.fetch_zhihu_hot,
            "github": self.fetch_github_trending,
            "baidu": self.fetch_baidu_hot,
        }
        method = fetch_methods.get(source_key)
        if not method:
            print(f"[Crawler] 不支持的数据源: {source_key}")
            return []
        hotspots = method(count=count)
        self.last_fetch[source_key] = datetime.now()
        return hotspots

    def fetch_all_enabled(self, per_source: int = 10) -> List[Dict[str, Any]]:
        all_hotspots = []
        for source_key, config in self.DATA_SOURCES.items():
            if not config["enabled"]:
                continue
            try:
                hotspots = self.fetch_from_source(source_key, count=per_source)
                all_hotspots.extend(hotspots)
                time.sleep(1)
            except Exception as e:
                print(f"[Crawler] 抓取 {config['name']} 失败: {e}")
        all_hotspots.sort(key=lambda x: x["heat_score"], reverse=True)
        return all_hotspots

    def get_source_status(self) -> List[Dict[str, Any]]:
        statuses = []
        for key, config in self.DATA_SOURCES.items():
            last_fetch = self.last_fetch.get(key)
            statuses.append({
                "key": key,
                "name": config["name"],
                "type": config["type"],
                "enabled": config["enabled"],
                "priority": config["priority"],
                "url": config["url"],
                "last_fetch": last_fetch.isoformat() if last_fetch else None,
                "status": "active" if last_fetch else "inactive",
            })
        return statuses


crawler_service = CrawlerService()