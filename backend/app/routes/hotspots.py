from fastapi import APIRouter, HTTPException, Query
from typing import List, Optional, Dict, Any
from backend.app.models import (
    HotspotResponse,
    HotspotList,
    AIAnalysisRequest,
    AIAnalysisResponse,
    TrendDataPoint,
    CategoryStat,
    SourceResponse,
    SourceToggle,
)
from backend.app.services.data_service import data_service
from backend.app.services.source_service import source_service
from backend.app.services.openrouter import openrouter_service
from backend.app.services.crawler_service import crawler_service

router = APIRouter(prefix="/api")


@router.get("/hotspots", response_model=HotspotList)
async def get_hotspots(
    sort: str = Query(default="heat_desc", description="排序方式"),
    category: Optional[str] = Query(default=None, description="分类筛选"),
    source: Optional[str] = Query(default=None, description="来源筛选"),
    sentiment: Optional[str] = Query(default=None, description="情感筛选: positive/neutral/negative/unanalyzed"),
    heat_min: Optional[float] = Query(default=None, description="热度最小值"),
    heat_max: Optional[float] = Query(default=None, description="热度最大值"),
    time_range: Optional[str] = Query(default=None, description="时间范围: today/3days/7days"),
    has_ai_summary: Optional[bool] = Query(default=None, description="是否有AI摘要"),
    q: Optional[str] = Query(default=None, description="关键词搜索"),
    limit: int = Query(default=50, le=200, description="返回数量限制"),
):
    """获取所有热点话题，支持排序和筛选"""
    items = data_service.filter_and_sort_hotspots(
        sort=sort,
        category=category,
        source=source,
        sentiment=sentiment,
        heat_min=heat_min,
        heat_max=heat_max,
        time_range=time_range,
        has_ai_summary=has_ai_summary,
        q=q,
        limit=limit,
    )
    if not items:
        count = data_service.refresh_from_crawler(per_source=10)
        items = data_service.filter_and_sort_hotspots(
            sort=sort,
            category=category,
            source=source,
            sentiment=sentiment,
            heat_min=heat_min,
            heat_max=heat_max,
            time_range=time_range,
            has_ai_summary=has_ai_summary,
            q=q,
            limit=limit,
        )
    return HotspotList(items=items, total=len(items))


@router.post("/refresh")
async def refresh_hotspots(per_source: int = Query(default=10, le=30)):
    """从所有启用的真实数据源抓取最新热点"""
    count = data_service.refresh_from_crawler(per_source=per_source)
    items = data_service.get_all_hotspots()
    return {
        "message": f"已从真实数据源抓取 {count} 条热点",
        "total": count,
        "hotspots": items[:50],
    }


@router.get("/stats")
async def get_data_stats() -> Dict[str, Any]:
    """获取数据服务统计信息"""
    return data_service.get_stats()


@router.get("/hotspots/{hotspot_id}", response_model=HotspotResponse)
async def get_hotspot(hotspot_id: int):
    """获取单个热点详情"""
    hotspot = data_service.get_hotspot_by_id(hotspot_id)
    if not hotspot:
        raise HTTPException(status_code=404, detail="热点话题不存在")
    return hotspot


@router.post("/analyze", response_model=AIAnalysisResponse)
async def analyze_text(request: AIAnalysisRequest):
    """使用 OpenRouter AI 分析文本情感和摘要"""
    result = await openrouter_service.analyze_sentiment_and_summary(
        text=request.text, topic=request.topic
    )
    return AIAnalysisResponse(**result)


@router.get("/trends", response_model=List[TrendDataPoint])
async def get_trends():
    """获取热度趋势数据"""
    return data_service.get_trend_data()


@router.get("/categories", response_model=List[CategoryStat])
async def get_category_stats():
    """获取分类统计数据"""
    return data_service.get_category_stats()


@router.get("/report/daily")
async def get_daily_report():
    """生成每日 AI 洞察报告"""
    hotspots = data_service.get_all_hotspots()
    report = await openrouter_service.generate_daily_report(hotspots)
    return {"report": report, "generated_at": __import__("datetime").datetime.now().isoformat()}


@router.post("/hotspots/{hotspot_id}/analyze")
async def analyze_hotspot(hotspot_id: int):
    """对特定热点进行 AI 深度分析"""
    hotspot = data_service.get_hotspot_by_id(hotspot_id)
    if not hotspot:
        raise HTTPException(status_code=404, detail="热点话题不存在")

    result = await openrouter_service.analyze_sentiment_and_summary(
        text=hotspot.get("ai_summary", hotspot["title"]), topic=hotspot["title"]
    )

    # 更新热点数据
    hotspot["sentiment"] = result.get("sentiment")
    hotspot["sentiment_score"] = result.get("sentiment_score")
    hotspot["ai_summary"] = result.get("summary")

    return {
        "hotspot_id": hotspot_id,
        "analysis": result,
    }


# ========== 信息源管理 API ==========

@router.get("/sources", response_model=List[SourceResponse])
async def get_sources():
    """获取所有信息源配置"""
    return source_service.get_all_sources()


@router.get("/sources/stats")
async def get_source_stats():
    """获取各信息源统计信息"""
    return source_service.get_source_stats()


@router.post("/sources/toggle")
async def toggle_source(request: SourceToggle):
    """启用/禁用信息源"""
    result = source_service.toggle_source(request.source_id, request.enabled)
    if not result:
        raise HTTPException(status_code=404, detail="信息源不存在")
    return {
        "source_id": request.source_id,
        "enabled": request.enabled,
        "status": result["status"],
        "message": f"信息源 '{result['name']}' 已{'启用' if request.enabled else '禁用'}",
    }


@router.post("/sources/fetch/{source_name}")
async def fetch_from_source(source_name: str, count: int = Query(default=5, le=20)):
    """从指定信息源抓取热点"""
    source = next((s for s in source_service.sources if s["name"] == source_name), None)
    if not source:
        raise HTTPException(status_code=404, detail=f"信息源 '{source_name}' 不存在")
    if not source["enabled"]:
        raise HTTPException(status_code=400, detail=f"信息源 '{source_name}' 已禁用，请先启用")

    hotspots = source_service.fetch_hotspots_from_source(source_name, count=count)

    # 将抓取的热点添加到数据服务中
    for h in hotspots:
        data_service.hotspots.append(h)

    return {
        "source": source_name,
        "fetched_count": len(hotspots),
        "hotspots": hotspots,
    }


@router.post("/sources/fetch-all")
async def fetch_all_enabled(per_source: int = Query(default=3, le=10)):
    """从所有启用的信息源抓取热点"""
    enabled_sources = source_service.get_enabled_sources()
    if not enabled_sources:
        raise HTTPException(status_code=400, detail="没有启用的信息源")

    all_hotspots = source_service.fetch_all_enabled_sources(per_source=per_source)

    # 将抓取的热点添加到数据服务中
    for h in all_hotspots:
        data_service.hotspots.append(h)

    source_counts = {}
    for h in all_hotspots:
        src = h["source"]
        source_counts[src] = source_counts.get(src, 0) + 1

    return {
        "total_fetched": len(all_hotspots),
        "sources_used": [s["name"] for s in enabled_sources],
        "source_counts": source_counts,
        "hotspots": all_hotspots[:20],  # 只返回前 20 个预览
    }


@router.get("/hotspots/by-source/{source_name}")
async def get_hotspots_by_source(source_name: str):
    """获取特定信息源的热点"""
    items = [h for h in data_service.get_all_hotspots() if h["source"] == source_name]
    return {"source": source_name, "items": items, "total": len(items)}


# ========== 搜索 API ==========

@router.get("/search")
async def search_hotspots(
    q: str = Query(..., description="搜索关键词"),
    count: int = Query(default=20, le=50, description="返回结果数量"),
):
    """
    搜索热点信息。
    
    如果关键词被判断为账号名（博主/官方/账号），会优先搜索账号信息；
    否则会从百度、Bing 等搜索引擎获取搜索结果。
    无需 API Key。
    """
    if not q or not q.strip():
        raise HTTPException(status_code=400, detail="搜索关键词不能为空")

    keyword = q.strip()
    all_results: List[Dict[str, Any]] = []

    # 判断是否为账号名
    is_account = crawler_service._is_likely_account_name(keyword)

    if is_account:
        # 优先搜索账号信息
        account_results = crawler_service.search_account(keyword=keyword, count=count)
        all_results.extend(account_results)
        remaining = count - len(all_results)
        if remaining > 0:
            # 补充普通搜索结果
            web_results = crawler_service.search_baidu(keyword=keyword, count=remaining)
            all_results.extend(web_results)
    else:
        # 普通搜索：从百度和 Bing 获取结果
        baidu_results = crawler_service.search_baidu(keyword=keyword, count=count // 2 + 5)
        bing_results = crawler_service.search_bing(keyword=keyword, count=count // 2 + 5)
        all_results.extend(baidu_results)
        all_results.extend(bing_results)

    # 去重（按标题）
    seen_titles = set()
    unique_results = []
    for r in all_results:
        title = r.get("title", "")
        if title and title not in seen_titles:
            seen_titles.add(title)
            unique_results.append(r)

    # 按热度排序并限制数量
    unique_results.sort(key=lambda x: x.get("heat_score", 0), reverse=True)
    unique_results = unique_results[:count]

    return {
        "keyword": keyword,
        "is_account": is_account,
        "total": len(unique_results),
        "results": unique_results,
    }


@router.get("/search/sources")
async def get_search_sources():
    """获取可用的搜索源列表"""
    return {
        "sources": [
            {
                "key": "baidu_search",
                "name": "百度搜索",
                "type": "search",
                "description": "百度网页搜索，无需 API Key",
                "enabled": True,
            },
            {
                "key": "bing_search",
                "name": "Bing 搜索",
                "type": "search",
                "description": "Bing 网页搜索，无需 API Key",
                "enabled": True,
            },
            {
                "key": "weibo_user",
                "name": "微博账号",
                "type": "account",
                "description": "微博用户/博主搜索，无需 API Key",
                "enabled": True,
            },
            {
                "key": "bilibili_user",
                "name": "B站账号",
                "type": "account",
                "description": "B站 UP 主搜索，无需 API Key",
                "enabled": True,
            },
            {
                "key": "zhihu_user",
                "name": "知乎账号",
                "type": "account",
                "description": "知乎用户/官方账号搜索，无需 API Key",
                "enabled": True,
            },
        ]
    }