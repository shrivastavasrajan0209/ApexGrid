import asyncio
import json
import os
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import Column, Float, String, Text, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

load_dotenv()

# ----------------------------------------------------------------------------
# DATABASE CONFIGURATION (SQLite locally, PostgreSQL automatically in cloud)
# ----------------------------------------------------------------------------
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./apexgrid_cache.db")
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class ApiCache(Base):
    '''Persistent cache table for Jolpica, OpenF1, and RSS responses.'''

    __tablename__ = "api_cache"

    cache_key = Column(String(512), primary_key=True, index=True)
    payload_json = Column(Text, nullable=False)
    updated_at = Column(Float, nullable=False)


Base.metadata.create_all(bind=engine)

# ----------------------------------------------------------------------------
# FASTAPI APPLICATION & CORS
# ----------------------------------------------------------------------------
app = FastAPI(
    title="ApexGrid F1 Analytics API",
    description="Full-stack FastAPI backend for F1 standings, results, telemetry, and paddock news.",
    version="2.0.0",
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "HEAD", "OPTIONS"],
    allow_headers=["Accept", "Content-Type"],
)

JOLPICA_BASE = "https://api.jolpi.ca/ergast/f1"
OPENF1_BASE = "https://api.openf1.org/v1"
F1_RSS_URL = "https://www.motorsport.com/rss/f1/news/"


# ----------------------------------------------------------------------------
# DATABASE-BACKED TTL FETCH HELPER
# ----------------------------------------------------------------------------
def read_db_cache(key: str, ttl_seconds: int) -> Optional[Any]:
    db = SessionLocal()
    try:
        row = db.query(ApiCache).filter(ApiCache.cache_key == key).first()
        if row and (time.time() - row.updated_at) < ttl_seconds:
            return json.loads(row.payload_json)
        return None
    finally:
        db.close()


def write_db_cache(key: str, data: Any) -> None:
    db = SessionLocal()
    try:
        serialized = json.dumps(data)
        row = db.query(ApiCache).filter(ApiCache.cache_key == key).first()
        if row:
            row.payload_json = serialized
            row.updated_at = time.time()
        else:
            db.add(ApiCache(cache_key=key, payload_json=serialized, updated_at=time.time()))
        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()


_LAST_FORCED_REFRESH: Dict[str, float] = {}

def enforce_refresh_cooldown(key: str, cooldown_seconds: int = 60) -> None:
    now = time.monotonic()
    previous = _LAST_FORCED_REFRESH.get(key)
    if previous is not None and now - previous < cooldown_seconds:
        raise HTTPException(status_code=429, detail="Refresh cooldown active. Please retry in 60 seconds.")
    _LAST_FORCED_REFRESH[key] = now

async def fetch_json_cached(
    url: str,
    ttl_seconds: int = 300,
    force_refresh: bool = False,
    timeout: float = 10.0,
) -> Dict[str, Any]:
    if not force_refresh:
        cached = read_db_cache(url, ttl_seconds)
        if cached is not None:
            return {"data": cached, "source": "cached"}

    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        resp = await client.get(url, headers={"User-Agent": "ApexGrid-F1-Dashboard/2.0"})
        resp.raise_for_status()
        data = resp.json()
        write_db_cache(url, data)
        return {"data": data, "source": "live"}


# ----------------------------------------------------------------------------
# API ROUTES
# ----------------------------------------------------------------------------
@app.get("/api/health")
async def health_check():
    return {
        "status": "ok",
        "service": "ApexGrid F1 API",
        "database": "postgresql" if "postgresql" in DATABASE_URL else "sqlite",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/seasons/latest")
async def get_latest_season():
    '''Probes Jolpica /current.json to auto-detect new F1 seasons.'''
    try:
        res = await fetch_json_cached(f"{JOLPICA_BASE}/current.json", ttl_seconds=900)
        season_str = res["data"].get("MRData", {}).get("RaceTable", {}).get("season")
        latest_year = int(season_str) if season_str else max(2026, datetime.now().year)
        return {"latestSeason": latest_year, "source": res["source"]}
    except Exception:
        return {"latestSeason": max(2026, datetime.now().year), "source": "fallback"}


@app.get("/api/seasons/{year}/bundle")
async def get_season_bundle(year: int, refresh: bool = False):
    '''Fetches drivers standings, constructors standings, and calendar in one call.'''
    enforce_refresh_cooldown(f"season:{year}")
    if year < 2021 or year > 2035:
        raise HTTPException(status_code=400, detail="Season year out of supported range.")

    ttl = 120 if year >= datetime.now().year else 86400
    urls = [
        f"{JOLPICA_BASE}/{year}/driverStandings.json",
        f"{JOLPICA_BASE}/{year}/constructorStandings.json",
        f"{JOLPICA_BASE}/{year}.json",
    ]
    results = await asyncio.gather(
        *(fetch_json_cached(u, ttl_seconds=ttl, force_refresh=refresh) for u in urls),
        return_exceptions=True,
    )

    drivers: List[Any] = []
    constructors: List[Any] = []
    races: List[Any] = []
    sources: List[str] = []

    if not isinstance(results[0], Exception):
        lists = results[0]["data"].get("MRData", {}).get("StandingsTable", {}).get("StandingsLists", [])
        drivers = lists[0].get("DriverStandings", []) if lists else []
        sources.append(results[0]["source"])

    if not isinstance(results[1], Exception):
        lists = results[1]["data"].get("MRData", {}).get("StandingsTable", {}).get("StandingsLists", [])
        constructors = lists[0].get("ConstructorStandings", []) if lists else []
        sources.append(results[1]["source"])

    if not isinstance(results[2], Exception):
        races = results[2]["data"].get("MRData", {}).get("RaceTable", {}).get("Races", [])
        sources.append(results[2]["source"])

    source = "live" if "live" in sources else ("cached" if "cached" in sources else "fallback")
    return {
        "season": year,
        "drivers": drivers,
        "constructors": constructors,
        "races": races,
        "source": source,
    }


@app.get("/api/seasons/{year}/races/{round_num}")
async def get_race_details(year: int, round_num: str, refresh: bool = False):
    '''Fetches race results, qualifying splits, and pit stops for a Grand Prix.'''
    enforce_refresh_cooldown(f"race:{year}:{round_num}")
    if year < 2021 or year > 2035:
        raise HTTPException(status_code=400, detail="Year must be between 2021 and 2035.")
    if not round_num.isdigit() or not 1 <= int(round_num) <= 30:
        raise HTTPException(status_code=400, detail="Round must be a number between 1 and 30.")
    ttl = 120 if year >= datetime.now().year else 86400
    urls = [
        f"{JOLPICA_BASE}/{year}/{round_num}/results.json",
        f"{JOLPICA_BASE}/{year}/{round_num}/qualifying.json",
        f"{JOLPICA_BASE}/{year}/{round_num}/pitstops.json?limit=60",
    ]
    res_list = await asyncio.gather(
        *(fetch_json_cached(u, ttl_seconds=ttl, force_refresh=refresh) for u in urls),
        return_exceptions=True,
    )

    race_results, qualifying, pit_stops = [], [], []
    source = "fallback"

    if not isinstance(res_list[0], Exception):
        races = res_list[0]["data"].get("MRData", {}).get("RaceTable", {}).get("Races", [])
        race_results = races[0].get("Results", []) if races else []
        source = res_list[0]["source"]

    if not isinstance(res_list[1], Exception):
        races = res_list[1]["data"].get("MRData", {}).get("RaceTable", {}).get("Races", [])
        qualifying = races[0].get("QualifyingResults", []) if races else []

    if not isinstance(res_list[2], Exception):
        races = res_list[2]["data"].get("MRData", {}).get("RaceTable", {}).get("Races", [])
        pit_stops = races[0].get("PitStops", []) if races else []

    return {
        "results": race_results,
        "qualifying": qualifying,
        "pitStops": pit_stops,
        "source": source,
    }


@app.get("/api/seasons/{year}/h2h")
async def get_head_to_head(year: int, driver1: str = Query(...), driver2: str = Query(...)):
    '''Compares two drivers race-by-race across a season.'''
    if year < 2021 or year > 2035:
        raise HTTPException(status_code=400, detail="Year must be between 2021 and 2035.")
    valid_id = lambda value: 1 <= len(value) <= 40 and all(c.isalnum() or c in "_-" for c in value)
    if not valid_id(driver1) or not valid_id(driver2):
        raise HTTPException(status_code=400, detail="Invalid driver ID.")
    if driver1 == driver2:
        raise HTTPException(status_code=400, detail="Choose two different drivers.")
    ttl = 300 if year >= datetime.now().year else 86400
    u1 = f"{JOLPICA_BASE}/{year}/drivers/{driver1}/results.json?limit=30"
    u2 = f"{JOLPICA_BASE}/{year}/drivers/{driver2}/results.json?limit=30"
    r1, r2 = await asyncio.gather(
        fetch_json_cached(u1, ttl_seconds=ttl),
        fetch_json_cached(u2, ttl_seconds=ttl),
        return_exceptions=True,
    )
    races1 = r1["data"].get("MRData", {}).get("RaceTable", {}).get("Races", []) if not isinstance(r1, Exception) else []
    races2 = r2["data"].get("MRData", {}).get("RaceTable", {}).get("Races", []) if not isinstance(r2, Exception) else []
    return {"driver1Races": races1, "driver2Races": races2}


@app.get("/api/drivers/headshots")
async def get_driver_headshots():
    '''Fetches and caches official OpenF1 driver headshots for 6 hours.'''
    try:
        res = await fetch_json_cached(f"{OPENF1_BASE}/drivers?session_key=latest", ttl_seconds=21600)
        headshots: Dict[str, str] = {}
        if isinstance(res["data"], list):
            for d in res["data"]:
                url = d.get("headshot_url")
                if url:
                    if d.get("name_acronym"):
                        headshots[d["name_acronym"].upper()] = url
                    if d.get("last_name"):
                        headshots[d["last_name"].lower()] = url
        return {"headshots": headshots, "source": res["source"]}
    except Exception:
        return {"headshots": {}, "source": "fallback"}


@app.get("/api/telemetry/sessions")
async def get_telemetry_sessions(year: int):
    if year < 2020 or year > 2035:
        raise HTTPException(status_code=400, detail="Year must be between 2020 and 2035.")
    try:
        res = await fetch_json_cached(f"{OPENF1_BASE}/sessions?year={year}&session_name=Race", ttl_seconds=1800)
        return {"sessions": res["data"] if isinstance(res["data"], list) else [], "source": res["source"]}
    except Exception:
        return {"sessions": [], "source": "fallback"}


@app.get("/api/telemetry/stints")
async def get_telemetry_stints(session_key: str):
    if not session_key.isdigit() or not 1 <= len(session_key) <= 20:
        raise HTTPException(status_code=400, detail="Invalid telemetry session key.")
    try:
        s_res, d_res = await asyncio.gather(
            fetch_json_cached(f"{OPENF1_BASE}/stints?session_key={session_key}", ttl_seconds=3600),
            fetch_json_cached(f"{OPENF1_BASE}/drivers?session_key={session_key}", ttl_seconds=3600),
        )
        return {"stints": s_res["data"], "drivers": d_res["data"], "source": s_res["source"]}
    except Exception:
        return {"stints": [], "drivers": [], "source": "fallback"}


@app.get("/api/news")
async def get_live_f1_news(refresh: bool = False):
    '''Fetches and parses live F1 RSS XML directly on the backend (zero rss2json limits).'''
    enforce_refresh_cooldown("news")
    cache_key = "rss_f1_news_xml"
    if not refresh:
        cached = read_db_cache(cache_key, ttl_seconds=600)
        if cached is not None:
            return {"articles": cached, "source": "cached"}

    try:
        async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
            resp = await client.get(F1_RSS_URL, headers={"User-Agent": "ApexGrid-F1-Dashboard/2.0"})
            resp.raise_for_status()

        root = ET.fromstring(resp.text)
        items = []
        for idx, item in enumerate(root.findall(".//item")[:10]):
            title = (item.findtext("title") or "").strip()
            link = (item.findtext("link") or "").strip()
            pub_date = (item.findtext("pubDate") or "").strip()
            desc = (item.findtext("description") or "").strip()
            if title:
                items.append(
                    {
                        "id": f"rss-{idx}-{abs(hash(title)) % 100000}",
                        "title": title,
                        "team": "F1 Paddock",
                        "teamId": "ferrari",
                        "category": "Live Wire",
                        "date": pub_date[:16] if pub_date else "Latest",
                        "source": "Motorsport.com RSS",
                        "summary": desc[:220],
                        "body": desc,
                        "link": link,
                    }
                )
        write_db_cache(cache_key, items)
        return {"articles": items, "source": "live"}
    except Exception:
        return {"articles": [], "source": "fallback"}

