"""DataService 单元测试 - 测试筛选、排序和持久化功能"""
import json
import os
import sys
import tempfile
from datetime import datetime
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.app.services.data_service import data_service


class TestDataServiceFilterAndSort:
    """测试筛选和排序功能"""

    def setup_method(self):
        data_service.hotspots = []
        data_service._next_id = 1
        data_service._last_refresh = None

        test_data = [
            {
                "id": 1,
                "title": "AI 技术突发新闻",
                "category": "科技",
                "heat_score": 95.0,
                "source": "百度热搜",
                "url": "https://example.com/1",
                "created_at": "2026-12-04T10:00:00",
                "publish_time": "2026-12-04T09:00:00",
                "description": "人工智能领域重大突破",
                "like_count": 1000,
                "retweet_count": 500,
                "reply_count": 200,
                "view_count": 10000,
                "author_name": "科技博主",
                "author_verified": True,
                "sentiment": "positive",
                "sentiment_score": 0.8,
                "ai_summary": "AI 相关摘要",
                "ai_relevance_reason": "与 AI 技术高度相关",
                "keywords": ["AI", "人工智能"],
            },
            {
                "id": 2,
                "title": "娱乐圈八卦新闻",
                "category": "娱乐",
                "heat_score": 60.0,
                "source": "微博",
                "url": "https://example.com/2",
                "created_at": "2026-12-04T11:00:00",
                "publish_time": "2026-12-04T10:30:00",
                "description": "明星绯闻",
                "like_count": 500,
                "retweet_count": 200,
                "reply_count": 100,
                "view_count": 5000,
                "author_name": "娱乐号",
                "author_verified": False,
                "sentiment": "neutral",
                "sentiment_score": 0.1,
                "ai_summary": None,
                "ai_relevance_reason": None,
                "keywords": [],
            },
            {
                "id": 3,
                "title": "体育比赛结果",
                "category": "体育",
                "heat_score": 30.0,
                "source": "B站",
                "url": "https://example.com/3",
                "created_at": "2026-12-03T10:00:00",
                "publish_time": "2026-12-03T09:00:00",
                "description": "篮球比赛结果",
                "like_count": 100,
                "retweet_count": 50,
                "reply_count": 30,
                "view_count": 2000,
                "author_name": "体育评论员",
                "author_verified": True,
                "sentiment": "negative",
                "sentiment_score": -0.5,
                "ai_summary": None,
                "ai_relevance_reason": None,
                "keywords": [],
            },
        ]
        data_service.hotspots = test_data
        data_service._next_id = 4

    def test_sort_heat_desc(self):
        items = data_service.filter_and_sort_hotspots(sort="heat_desc")
        assert items[0]["heat_score"] == 95.0
        assert items[1]["heat_score"] == 60.0
        assert items[2]["heat_score"] == 30.0

    def test_sort_heat_asc(self):
        items = data_service.filter_and_sort_hotspots(sort="heat_asc")
        assert items[0]["heat_score"] == 30.0
        assert items[1]["heat_score"] == 60.0
        assert items[2]["heat_score"] == 95.0

    def test_filter_category(self):
        items = data_service.filter_and_sort_hotspots(category="科技")
        assert len(items) == 1
        assert items[0]["title"] == "AI 技术突发新闻"

    def test_filter_source(self):
        items = data_service.filter_and_sort_hotspots(source="微博")
        assert len(items) == 1
        assert items[0]["title"] == "娱乐圈八卦新闻"

    def test_filter_sentiment_positive(self):
        items = data_service.filter_and_sort_hotspots(sentiment="positive")
        assert len(items) == 1
        assert items[0]["sentiment"] == "positive"

    def test_filter_sentiment_negative(self):
        items = data_service.filter_and_sort_hotspots(sentiment="negative")
        assert len(items) == 1
        assert items[0]["sentiment"] == "negative"

    def test_filter_heat_min(self):
        items = data_service.filter_and_sort_hotspots(heat_min=50)
        assert len(items) == 2

    def test_filter_heat_max(self):
        items = data_service.filter_and_sort_hotspots(heat_max=50)
        assert len(items) == 1

    def test_filter_keyword(self):
        items = data_service.filter_and_sort_hotspots(q="AI")
        assert len(items) == 1
        assert "AI" in items[0]["title"]

    def test_filter_has_ai_summary(self):
        items = data_service.filter_and_sort_hotspots(has_ai_summary=True)
        assert len(items) == 1
        assert items[0]["ai_summary"] is not None

        items = data_service.filter_and_sort_hotspots(has_ai_summary=False)
        assert len(items) == 2

    def test_limit(self):
        items = data_service.filter_and_sort_hotspots(limit=1)
        assert len(items) == 1

    def test_sort_comprehensive(self):
        items = data_service.filter_and_sort_hotspots(sort="comprehensive")
        assert len(items) == 3

    def test_sort_source(self):
        items = data_service.filter_and_sort_hotspots(sort="source")
        assert len(items) == 3


class TestDataServicePersistence:
    """测试数据持久化功能"""

    def setup_method(self):
        data_service.hotspots = []
        data_service._next_id = 1
        data_service._last_refresh = None

    def test_save_and_load(self):
        tmpdir = tempfile.mkdtemp()
        data_service.data_file = Path(tmpdir) / "test_hotspots.json"
        data_service.data_file.parent.mkdir(parents=True, exist_ok=True)

        data_service.hotspots = [
            {
                "id": 1,
                "title": "测试热点",
                "category": "科技",
                "heat_score": 80.0,
                "source": "测试源",
                "url": "",
                "created_at": datetime.now().isoformat(),
            }
        ]
        data_service._next_id = 2
        data_service._last_refresh = datetime.now()

        data_service.save_to_file()
        assert data_service.data_file.exists()

        data_service.hotspots = []
        data_service._next_id = 1
        data_service.load_from_file()

        assert len(data_service.hotspots) == 1
        assert data_service.hotspots[0]["title"] == "测试热点"
        assert data_service._next_id == 2

        import shutil
        shutil.rmtree(tmpdir)

    def test_load_nonexistent_file(self):
        data_service.data_file = Path("/nonexistent/path/hotspots.json")
        data_service.load_from_file()
        assert data_service.hotspots == []