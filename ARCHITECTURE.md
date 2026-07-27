# GeoGuard prototype architecture

## Product flow

```text
NASA GIBS imagery ───────────────┐
NASA EONET hazard events ────────┤
Open-Meteo conditions/forecast ──┼─> FastAPI aggregation ─> Explainable risk index ─> Human review
GBIF occurrence records ─────────┤              │                         │
Human reports / SQLite ──────────┘              ├─> Atlas + evidence UI   ├─> Intervention Lab
                                                 └─> Source register        └─> Proof of Recovery
```

## Front end

- Vanilla HTML, CSS and JavaScript for an easy-to-run competition build.
- Responsive startup, Global, Southern Africa and Botswana experiences.
- Leaflet atlas with NASA GIBS and OpenStreetMap layers.
- SVG charts generated in the browser without a charting dependency.
- Clear visual classes for published facts, live/service observations and model estimates.

## Back end

- FastAPI REST service.
- SQLite field-report persistence.
- Pydantic validation.
- Async API aggregation with HTTP timeouts and in-memory caching.
- Transparent source registry and evidence register.
- Local prototype evidence-review workflow.

## Current prediction method

The index uses only connected inputs and re-normalises by available configured weights:

```text
risk = Σ(component score × configured weight) / Σ(available configured weights)
```

Configured components:

- Weather stress: 0.30
- NASA Earth-observation hazard-event signals: 0.40
- Human reports: 0.30

Verified reports receive full contribution. Unverified reports receive a 0.40 verification factor. All of these values are prototype configuration and require ecological calibration.

## Production requirements

A real deployment should add:

- authenticated users, partner organisations and role-based access;
- immutable review and intervention audit logs;
- PostGIS or another geospatial database;
- object storage for report media and sensor evidence;
- validated satellite-derived features such as vegetation, water, active-fire and burn-severity change;
- model calibration against historical and field-verified outcomes;
- uncertainty quantification, drift monitoring and alert-performance evaluation;
- sensitive-species location masking and access policies;
- community consent, data ownership and benefit-sharing agreements;
- integrations with approved conservation operations platforms.
