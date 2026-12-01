# Production health checks

Point load balancers and CapRover HTTP health probes at:

```http
GET /api/v1/health
```

Expect `200` with `database.status` of `UP`.

Do **not** use `GET /` against the API container — the NestJS app is mounted under `/api/v1` only, so `/` returns `404` and creates noisy logs.