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
async def get_hotspots():
    """获取所有热点话题，如无数据则自动抓取"""
    items = data_service.get_all_hotspots()
    if not items:
        count = data_service.refresh_from_crawler(per_source=10)
        items = data_service.get_all_hotspots()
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