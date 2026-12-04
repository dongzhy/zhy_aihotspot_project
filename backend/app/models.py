from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime


class HotspotBase(BaseModel):
    title: str
    category: str
    heat_score: float  # 0-100
    source: str
    url: Optional[str] = None


class HotspotCreate(HotspotBase):
    pass


class HotspotResponse(HotspotBase):
    id: int
    created_at: datetime
    # 发布时间（原始内容发布时间，不同于抓取时间）
    publish_time: Optional[datetime] = None
    # 描述/摘要
    description: Optional[str] = None
    # 互动数据
    like_count: Optional[int] = 0
    retweet_count: Optional[int] = 0
    reply_count: Optional[int] = 0
    view_count: Optional[int] = 0
    # 作者信息
    author_name: Optional[str] = None
    author_verified: Optional[bool] = False
    # AI 分析
    sentiment: Optional[str] = None
    sentiment_score: Optional[float] = None
    ai_summary: Optional[str] = None
    ai_relevance_reason: Optional[str] = None  # AI 相关性分析理由
    keywords: Optional[List[str]] = []  # 关键词标签

    class Config:
        from_attributes = True


class HotspotList(BaseModel):
    items: List[HotspotResponse]
    total: int


class AIAnalysisRequest(BaseModel):
    text: str
    topic: str


class AIAnalysisResponse(BaseModel):
    sentiment: str  # positive, neutral, negative
    sentiment_score: float  # -1 to 1
    summary: str
    keywords: List[str]
    prediction: str


class TrendDataPoint(BaseModel):
    date: str
    heat_score: float
    topic_count: int


class CategoryStat(BaseModel):
    category: str
    count: int
    avg_heat: float


# ========== 信息源配置模型 ==========
class SourceBase(BaseModel):
    name: str
    type: str  # search, social, video, community, news
    description: str
    enabled: bool = True
    priority: int = 1  # 1-5，1 最高
    fetch_interval: int = 60  # 抓取间隔（分钟）
    url: Optional[str] = None


class SourceCreate(SourceBase):
    pass


class SourceResponse(SourceBase):
    id: int
    last_fetch: Optional[datetime] = None
    total_hotspots: int = 0
    status: str = "inactive"  # active, inactive, error

    class Config:
        from_attributes = True


class SourceToggle(BaseModel):
    source_id: int
    enabled: bool