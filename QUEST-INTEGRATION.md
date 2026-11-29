# INTOS Quest Stage 5 integration

Quest Lab is placed inside the Opportunity tool group.

Flow:

Chat -> structured Quest proposal -> human review -> Quest Board -> frozen experiment -> result -> Decision Center -> Decision Memory.

The frontend first tries `VITE_QUEST_API_URL` or `/api/v1`. If the backend is unavailable it uses a local Stage 5 fallback so the interface remains reviewable.

Local backend:

```bash
cd INTOS-Quest/backend
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

INTOS frontend Vite proxies `/api/v1` to port 8000.
