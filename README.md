# 苗栗市市民診所搜尋系統（Miaoli Clinic Finder）

FastAPI 診所搜尋與疫苗資訊單頁網站，內附苗栗市 84 筆診所 CSV。營業時間以台灣時區 `Asia/Taipei` 判斷。

## 本機啟動

```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

開啟 `http://127.0.0.1:8000`。API 文件位於 `/docs`。

## 測試

```bash
pytest
```

測試涵蓋 CSV 診所筆數、缺漏評分、營業時間狀態與主要 API。

## Render 一鍵部署

將專案推送至 GitHub，在 Render 選擇 **New + → Blueprint** 並連結此儲存庫。Render 會讀取 `render.yaml`，安裝 `requirements.txt` 後以 `$PORT` 啟動 FastAPI 服務。部署後可用 `/api/health` 檢查服務狀態。

## API

- `GET /api/clinics`：支援 `check_time`、`specialty`、`keyword`、`open_now`、`night`、`saturday`、`sunday`、`subsidy`、`sort=rating|open`。
- `GET /api/vaccines`：提供公費流感疫苗提醒、合約院所與自費疫苗項目；可用 `exclude_senior_restrictions=true` 排除有限制院所。
- `GET /api/health`：健康檢查。

疫苗院所限制及接種規定可能依年度調整；出發前請致電院所確認當期資格、供應與庫存。
