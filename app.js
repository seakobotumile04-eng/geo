(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const state = {
    region: 'botswana',
    view: 'overview',
    evidence: [],
    sources: {},
    context: null,
    prediction: null,
    species: [],
    reports: [],
    interventions: [],
    recovery: null,
    modelCard: null,
    map: null,
    mapReady: false,
    mapLayers: {},
    markers: [],
    activeLayer: 'satellite',
    demoStep: 0,
    loading: false,
  };

  const REGION_COPY = {
    global: {
      eyebrow: 'PLANET-SCALE INTELLIGENCE',
      heroKicker: 'GLOBAL BIODIVERSITY WATCH',
      heroTitle: 'One planet. Millions of signals. Earlier action.',
      heroText: 'GeoGuard connects trusted global evidence, NASA Earth observation, open natural-event data and human reports to surface emerging biodiversity risk.',
      scale: 'GLOBAL SCALE',
      name: 'Global Atlas',
      subtitle: 'Climate · oceans · forests · freshwater',
      intro: 'Near-real-time NASA imagery, open natural-event data and field reports displayed at planetary scale.',
      center: [12, 5],
      zoom: 2,
      image: '/assets/blue_marble_2022.jpg',
      imageAlt: 'NASA Blue Marble view of Earth centred on Africa',
      imageCredit: 'NASA DSCOVR/EPIC Blue Marble 2022 · public domain',
    },
    southern_africa: {
      eyebrow: 'REGIONAL CONSERVATION INTELLIGENCE',
      heroKicker: 'SOUTHERN AFRICA REGIONAL WATCH',
      heroTitle: 'Protect connected landscapes across borders.',
      heroText: 'GeoGuard links fire, drought, weather, transboundary wildlife corridors and human evidence across Southern Africa, with KAZA as a flagship landscape.',
      scale: 'REGIONAL SCALE',
      name: 'Southern Africa',
      subtitle: 'KAZA · wetlands · savannas · corridors',
      intro: 'Regional NASA imagery, natural-event data and field reports across Southern African ecosystems and conservation corridors.',
      center: [-23, 24],
      zoom: 4,
      image: '/assets/southern_africa_satellite.jpg',
      imageAlt: 'NASA satellite image of Southern Africa',
      imageCredit: 'Jacques Descloitres / NASA · public domain',
    },
    botswana: {
      eyebrow: 'BOTSWANA CONSERVATION PILOT',
      heroKicker: 'BOTSWANA FEATURED PILOT',
      heroTitle: 'See the warning before the loss.',
      heroText: 'A human-and-satellite intelligence layer for the Okavango Delta, national wildlife corridors and Botswana’s threatened species.',
      scale: 'FEATURED PILOT',
      name: 'Botswana',
      subtitle: 'Okavango Delta · Chobe · Kalahari',
      intro: 'Near-real-time NASA imagery, natural-event data and locally submitted evidence across Botswana’s major conservation landscapes.',
      center: [-20.45, 24.55],
      zoom: 6,
      image: '/assets/okavango_aerial.jpg',
      imageAlt: 'Aerial view of the Okavango Delta in Botswana',
      imageCredit: 'Diego Delso · CC BY-SA 4.0 · Wikimedia Commons',
    },
  };

  const VIEW_COPY = {
    overview: ['EARTH INTELLIGENCE', 'Command Center'],
    atlas: ['SATELLITE + HUMAN DATA', 'Living Atlas'],
    forecast: ['EXPLAINABLE AI', 'Risk Forecast'],
    interventions: ['EVIDENCE-INFORMED ACTION', 'Intervention Lab'],
    recovery: ['MEASURABLE ECOLOGICAL OUTCOMES', 'Proof of Recovery'],
    species: ['ENDANGERED SPECIES', 'Species Watch'],
    reports: ['HUMAN-IN-THE-LOOP', 'Field Reports'],
    evidence: ['AUDITABLE BY DESIGN', 'Data & Evidence'],
  };

  const DEMO_STEPS = [
    {
      view: 'overview', region: 'global', title: 'Start with the global problem',
      text: 'GeoGuard begins with sourced evidence and live Earth-observation inputs. Every published number links to its origin; every model output is labelled as an estimate.'
    },
    {
      view: 'atlas', region: 'southern_africa', title: 'Zoom into Southern Africa',
      text: 'The same monitoring architecture scales to transboundary landscapes, combining NASA imagery, natural-event signals and local reports across borders.'
    },
    {
      view: 'overview', region: 'botswana', title: 'Make Botswana the proof point',
      text: 'Botswana provides depth: the Okavango Delta, major elephant populations, endangered wild dogs and strong regional relevance through KAZA.'
    },
    {
      view: 'forecast', region: 'botswana', title: 'Explain the AI—not just the score',
      text: 'GeoGuard shows which real inputs contributed to risk, their prototype weights, confidence and limitations. Experts still verify alerts before action.'
    },
    {
      view: 'interventions', region: 'botswana', title: 'Turn warning into accountable action',
      text: 'The Intervention Lab links each response option to the current drivers and to published conservation guidance. It recommends a decision path; people retain authority.'
    },
    {
      view: 'reports', region: 'botswana', title: 'Keep people inside the system',
      text: 'Rangers, researchers, NGOs and communities can add evidence. New reports remain visibly unverified until reviewed by an authorised conservation partner.'
    },
    {
      view: 'recovery', region: 'botswana', title: 'Prove ecological recovery',
      text: 'GeoGuard refuses to fabricate success. Recovery appears only after a verified baseline and comparable follow-up observations are available.'
    },
  ];

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>'"]/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    })[char]);
  }

  function formatDate(value, withTime = false) {
    if (!value) return 'Unknown date';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return escapeHTML(value);
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric',
      ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    }).format(date);
  }

  function formatNumber(value) {
    return new Intl.NumberFormat('en-US').format(value);
  }

  async function api(path, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeout || 12000);
    try {
      const response = await fetch(path, {
        ...options,
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        signal: controller.signal,
      });
      if (!response.ok) {
        let message = `${response.status} ${response.statusText}`;
        try {
          const payload = await response.json();
          message = payload.detail || message;
        } catch (_) {}
        throw new Error(message);
      }
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function toast(message, type = '') {
    const stack = $('#toastStack');
    const element = document.createElement('div');
    element.className = `toast ${type}`;
    element.textContent = message;
    stack.appendChild(element);
    setTimeout(() => element.remove(), 4200);
  }

  function setBusy(isBusy) {
    state.loading = isBusy;
    $('#refreshData')?.classList.toggle('spinning', isBusy);
  }

  function showApp(region = 'botswana') {
    state.region = region;
    $('#startup').hidden = true;
    $('#appShell').hidden = false;
    document.body.classList.add('app-open');
    setRegion(region, true);
  }

  function switchView(view, scroll = true) {
    if (!VIEW_COPY[view]) return;
    state.view = view;
    $$('.view').forEach((section) => section.classList.toggle('active', section.id === `view-${view}`));
    $$('.nav-item').forEach((button) => button.classList.toggle('active', button.dataset.view === view));
    const [eyebrow, title] = VIEW_COPY[view];
    $('#pageEyebrow').textContent = eyebrow;
    $('#pageTitle').textContent = title;
    $('.sidebar')?.classList.remove('open');
    if (view === 'atlas') {
      window.setTimeout(() => {
        initializeMap();
        updateMap();
      }, 80);
    }
    if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' });
    history.replaceState(null, '', `#${view}`);
  }

  async function setRegion(region, initial = false) {
    if (!REGION_COPY[region]) return;
    state.region = region;
    $$('.region-switcher button').forEach((button) => button.classList.toggle('active', button.dataset.region === region));
    updateRegionCopy();
    updateReportCoordinates();
    await refreshAll({ quiet: initial });
  }

  function updateRegionCopy() {
    const copy = REGION_COPY[state.region];
    $('#pageEyebrow').textContent = state.view === 'overview' ? copy.eyebrow : VIEW_COPY[state.view][0];
    $('#heroKicker').textContent = copy.heroKicker;
    $('#heroTitle').textContent = copy.heroTitle;
    $('#heroText').textContent = copy.heroText;
    $('#regionScaleLabel').textContent = copy.scale;
    $('#regionNameHero').textContent = copy.name;
    $('#regionSubtitleHero').textContent = copy.subtitle;
    $('#atlasIntro').textContent = copy.intro;
    const heroImage = $('#heroImage');
    heroImage.src = copy.image;
    heroImage.alt = copy.imageAlt;
    $('#heroSource').textContent = `Image: ${copy.imageCredit}`;

    const panel = $('#heroPanel');
    panel?.classList.remove('scope-global', 'scope-southern_africa', 'scope-botswana');
    panel?.classList.add(`scope-${state.region}`);
  }

  function updateReportCoordinates() {
    const form = $('#reportForm');
    if (!form) return;
    const copy = REGION_COPY[state.region];
    form.elements.latitude.value = copy.center[0];
    form.elements.longitude.value = copy.center[1];
  }

  async function refreshAll({ quiet = false } = {}) {
    if (state.loading) return;
    setBusy(true);
    try {
      const [evidenceData, contextData, predictionData, speciesData, reportsData, interventionData, recoveryData, modelCardData] = await Promise.all([
        api(`/api/evidence?scope=${encodeURIComponent(state.region)}`),
        api(`/api/live/context?region=${encodeURIComponent(state.region)}`, { timeout: 18000 }),
        api('/api/predict', {
          method: 'POST', body: JSON.stringify({ region: state.region, include_reports: true }), timeout: 20000,
        }),
        api(`/api/species?region=${encodeURIComponent(state.region)}&live_counts=false`),
        api(`/api/reports?region=${encodeURIComponent(state.region)}`),
        api(`/api/interventions?region=${encodeURIComponent(state.region)}`),
        api(`/api/recovery-framework?region=${encodeURIComponent(state.region)}`),
        api('/api/model-card'),
      ]);

      state.evidence = evidenceData.evidence || [];
      state.sources = { ...state.sources, ...(evidenceData.sources || {}) };
      state.context = contextData;
      state.prediction = predictionData;
      state.species = speciesData.species || [];
      state.reports = reportsData.reports || [];
      state.interventions = interventionData.interventions || [];
      state.recovery = recoveryData || null;
      state.modelCard = modelCardData || null;

      renderEvidenceMetrics();
      renderLiveContext();
      renderPrediction();
      renderSpecies();
      renderReports();
      renderInterventions();
      renderRecovery();
      renderSources();
      renderModelCard();
      updateMap();
      updateConnectionState();
      if (!quiet) toast('GeoGuard data refreshed.', 'success');
    } catch (error) {
      updateConnectionState(error);
      toast(`Could not refresh all services: ${error.message}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  function renderEvidenceMetrics() {
    const container = $('#evidenceMetrics');
    if (!container) return;
    const iconIds = ['i-paw', 'i-globe', 'i-data', 'i-satellite'];
    const visible = state.evidence.slice(0, 4);
    if (!visible.length) {
      container.innerHTML = '<div class="empty-state">No published evidence cards are configured for this scale.</div>';
      return;
    }
    container.innerHTML = visible.map((item, index) => {
      const source = item.source || state.sources[item.source_id] || {};
      return `<article class="metric-card" title="${escapeHTML(item.note || '')}">
        <div class="metric-top"><span class="metric-icon"><svg><use href="#${iconIds[index % iconIds.length]}"/></svg></span><span class="source-pill">Published fact</span></div>
        <strong class="metric-value">${escapeHTML(item.value)}</strong>
        <div class="metric-label">${escapeHTML(item.label)}</div>
        <a class="metric-source" href="${escapeHTML(source.url || '#')}" target="_blank" rel="noreferrer">${escapeHTML(source.publisher || source.name || 'Source')} · ${escapeHTML(source.year || '')} ↗</a>
      </article>`;
    }).join('');
  }

  function renderLiveContext() {
    const context = state.context || {};
    const weather = context.weather || {};
    const eonet = context.eonet || {};
    const satellite = context.satellite || {};
    const reports = context.human_reports || state.reports || [];

    $('#satelliteStatus').textContent = satellite.status === 'configured' ? 'Near-real-time layer' : 'Unavailable';
    $('#satelliteDate').textContent = satellite.date ? `NASA MODIS image date ${formatDate(satellite.date)}` : 'NASA GIBS imagery';

    if (weather.status === 'live') {
      const current = weather.current || {};
      $('#weatherStatus').textContent = 'Live';
      $('#weatherValue').textContent = [
        typeof current.temperature_2m === 'number' ? `${current.temperature_2m.toFixed(1)}°C` : null,
        typeof current.wind_speed_10m === 'number' ? `${current.wind_speed_10m.toFixed(1)} km/h wind` : null,
      ].filter(Boolean).join(' · ') || 'Live conditions received';
    } else {
      $('#weatherStatus').textContent = 'Offline';
      $('#weatherValue').textContent = 'Connect to retrieve Open-Meteo';
    }

    if (eonet.status === 'live') {
      $('#eventStatus').textContent = 'Live';
      $('#eventValue').textContent = `${eonet.count ?? 0} open event${eonet.count === 1 ? '' : 's'} in selected extent`;
    } else {
      $('#eventStatus').textContent = 'Offline';
      $('#eventValue').textContent = 'Connect to retrieve NASA EONET';
    }

    $('#humanStatus').textContent = 'Local backend';
    $('#humanValue').textContent = `${reports.length} submitted report${reports.length === 1 ? '' : 's'}`;
    $('#reportBadge').textContent = reports.length;
    $('#ledgerCount').textContent = `${reports.length} report${reports.length === 1 ? '' : 's'}`;

    renderEvents(eonet.events || []);
  }

  function renderEvents(events) {
    const list = $('#eventList');
    const count = $('#eonetCount');
    if (count) count.textContent = `${events.length} shown`;
    if (!list) return;
    if (!events.length) {
      list.innerHTML = `<div class="empty-state">${state.context?.eonet?.status === 'live' ? 'No open NASA EONET events intersect this selected extent.' : 'NASA EONET is unavailable. The rest of the prototype remains usable offline.'}</div>`;
      return;
    }
    list.innerHTML = events.slice(0, 12).map((event) => `<article class="event-row">
      <strong>${escapeHTML(event.title)}</strong>
      <small>${escapeHTML((event.categories || []).join(', ') || 'Natural event')} · ${formatDate(event.date, true)}</small>
      <div class="event-meta"><span class="meta-chip">NASA EONET</span><span class="meta-chip">${Number(event.latitude).toFixed(2)}, ${Number(event.longitude).toFixed(2)}</span></div>
    </article>`).join('');
  }

  function renderPrediction() {
    const prediction = state.prediction || {};
    const score = typeof prediction.score === 'number' ? prediction.score : null;
    const scoreText = score === null ? '—' : Math.round(score);
    const degrees = score === null ? 0 : Math.max(0, Math.min(360, score * 3.6));

    $('#riskScore').textContent = scoreText;
    $('#riskLevel').textContent = prediction.level || 'Insufficient live data';
    $('#riskConfidence').textContent = score === null ? '—' : `${prediction.confidence}%`;
    $('#riskSources').textContent = `${(prediction.components || []).length} connected`;
    $('#riskReports').textContent = prediction.inputs?.report_count ?? state.reports.length;
    $('#riskMethod').textContent = prediction.method_note || 'No model output is available.';
    $('#riskRing').style.background = `conic-gradient(var(--teal) ${degrees}deg, rgba(75,221,224,.15) ${degrees}deg)`;

    $('#forecastBigScore').textContent = scoreText;
    $('#forecastBigLevel').textContent = prediction.level || 'Insufficient live data';
    $('#forecastGenerated').textContent = prediction.generated_at ? `Generated ${formatDate(prediction.generated_at, true)} · ${prediction.confidence}% confidence` : 'Awaiting inputs.';
    $('#modelNote').textContent = prediction.method_note || 'This is decision support and requires expert verification.';
    $('#forecastBigScore').style.background = `radial-gradient(circle at center,#0b2230 58%,transparent 59%),conic-gradient(var(--teal) ${degrees}deg,rgba(75,221,224,.12) ${degrees}deg)`;

    renderDrivers(prediction.drivers || [], prediction.components || []);
    renderComponents(prediction.components || []);
    renderChart($('#forecastChart'), prediction.forecast || [], false);
    renderChart($('#modelChart'), prediction.forecast || [], true);
  }

  function renderDrivers(drivers, components) {
    const container = $('#riskDrivers');
    if (!container) return;
    const fallback = components.map((component) => `${component.label}: ${component.score}/100`);
    const items = drivers.length ? drivers : fallback;
    if (!items.length) {
      container.innerHTML = '<div class="empty-state">No live risk drivers are currently available. GeoGuard will not invent one.</div>';
      return;
    }
    container.innerHTML = items.slice(0, 5).map((driver, index) => `<div class="driver-item">
      <span class="driver-icon"><svg><use href="#i-alert"/></svg></span>
      <div><strong>${escapeHTML(driver)}</strong><small>${index === 0 ? 'Highest-priority available signal' : 'Contributing evidence signal'}</small></div>
      <span class="driver-score">${index + 1}</span>
    </div>`).join('');
  }

  function renderComponents(components) {
    const container = $('#componentList');
    if (!container) return;
    if (!components.length) {
      container.innerHTML = '<div class="empty-state">No live inputs could be scored. Connect to data services or submit a field report.</div>';
      return;
    }
    container.innerHTML = components.map((component) => `<article class="component-item">
      <div class="component-title"><span>${escapeHTML(component.label)}</span><strong>${escapeHTML(component.score)}/100</strong></div>
      <div class="component-bar"><span style="width:${Math.max(0, Math.min(100, component.score))}%"></span></div>
      <small>Prototype weight ${Math.round(component.weight * 100)}% · source: ${escapeHTML(state.sources[component.source_id]?.publisher || component.source_id)}</small>
    </article>`).join('');
  }

  function renderChart(container, points, detailed) {
    if (!container) return;
    if (!points.length) {
      container.innerHTML = '<div class="empty-chart">No forecast is shown because no supported live input could be retrieved.</div>';
      return;
    }
    const width = detailed ? 760 : 600;
    const height = detailed ? 270 : 220;
    const pad = { left: 38, right: 18, top: 18, bottom: 34 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const x = (index) => pad.left + (points.length === 1 ? plotW / 2 : (index / (points.length - 1)) * plotW);
    const y = (score) => pad.top + (1 - Number(score) / 100) * plotH;
    const line = points.map((point, index) => `${index ? 'L' : 'M'} ${x(index).toFixed(1)} ${y(point.score).toFixed(1)}`).join(' ');
    const area = `${line} L ${x(points.length - 1)} ${pad.top + plotH} L ${x(0)} ${pad.top + plotH} Z`;
    const grid = [0, 25, 50, 75, 100].map((value) => `<line class="chart-grid" x1="${pad.left}" y1="${y(value)}" x2="${width - pad.right}" y2="${y(value)}"/><text class="chart-label" x="5" y="${y(value) + 3}">${value}</text>`).join('');
    const labels = points.map((point, index) => `<text class="chart-label" text-anchor="middle" x="${x(index)}" y="${height - 10}">${escapeHTML(new Date(point.date).toLocaleDateString('en-GB', { weekday: 'short' }))}</text>`).join('');
    const dots = points.map((point, index) => `<circle class="chart-point" cx="${x(index)}" cy="${y(point.score)}" r="4"><title>${escapeHTML(point.date)}: ${escapeHTML(point.score)}/100</title></circle>`).join('');
    container.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Seven-day GeoGuard risk-model forecast">
      <defs><linearGradient id="chartArea-${detailed ? 'large' : 'small'}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4bdde0" stop-opacity=".28"/><stop offset="1" stop-color="#4bdde0" stop-opacity="0"/></linearGradient></defs>
      ${grid}<path d="${area}" fill="url(#chartArea-${detailed ? 'large' : 'small'})"/><path class="chart-line" d="${line}"/>${dots}${labels}
    </svg>`;
  }

  function renderSpecies() {
    const container = $('#speciesGrid');
    if (!container) return;
    if (!state.species.length) {
      container.innerHTML = '<div class="empty-state">No species cards are configured for this scale.</div>';
      return;
    }
    container.innerHTML = state.species.map((species) => {
      const source = species.source || state.sources[species.source_id] || {};
      const gbif = species.gbif;
      const liveValue = gbif?.status === 'live' ? formatNumber(gbif.record_count) : 'Not loaded';
      const liveLabel = gbif?.status === 'live' ? 'GBIF records' : 'Live occurrence data';
      return `<article class="panel species-card">
        <div class="species-image"><img src="/${escapeHTML(species.image)}" alt="${escapeHTML(species.common_name)}"/><span class="status-chip">${escapeHTML(species.status)}</span></div>
        <div class="species-body">
          <h3>${escapeHTML(species.common_name)}</h3><em>${escapeHTML(species.scientific_name)}</em>
          <p>${escapeHTML(species.why_monitor)}</p>
          <div class="species-data"><span>IUCN status<strong>${escapeHTML(species.status)}</strong></span><span>${escapeHTML(liveLabel)}<strong>${escapeHTML(liveValue)}</strong></span></div>
          <a class="metric-source" href="${escapeHTML(source.url || '#')}" target="_blank" rel="noreferrer">${escapeHTML(source.publisher || 'IUCN Red List')} ↗</a>
          <div class="species-credit">Image: ${escapeHTML(species.image_credit)}</div>
        </div>
      </article>`;
    }).join('');
  }

  async function loadGbifCounts() {
    const button = $('#loadGbif');
    button.disabled = true;
    button.textContent = 'Loading GBIF…';
    try {
      const data = await api(`/api/species?region=${encodeURIComponent(state.region)}&live_counts=true`, { timeout: 30000 });
      state.species = data.species || [];
      renderSpecies();
      toast('GBIF occurrence-record counts loaded. They are not population estimates.', 'success');
    } catch (error) {
      toast(`GBIF could not be reached: ${error.message}`, 'error');
    } finally {
      button.disabled = false;
      button.textContent = 'Load live GBIF record counts';
    }
  }

  function renderReports() {
    const list = $('#reportList');
    const mapList = $('#mapReportList');
    const reports = state.reports || [];
    $('#reportBadge').textContent = reports.length;
    $('#ledgerCount').textContent = `${reports.length} report${reports.length === 1 ? '' : 's'}`;
    $('#humanValue').textContent = `${reports.length} submitted report${reports.length === 1 ? '' : 's'}`;

    const html = reports.length ? reports.map((report) => reportRow(report, true)).join('') : '<div class="empty-state">No reports submitted at this scale.</div>';
    if (list) list.innerHTML = html;
    if (mapList) mapList.innerHTML = reports.length ? reports.slice(0, 8).map((report) => reportRow(report, false)).join('') : '<div class="empty-state">No human reports at this scale.</div>';
  }

  function reportRow(report, reviewable = false) {
    const reviewDetails = report.verified
      ? `<div class="review-result"><strong>Reviewed by ${escapeHTML(report.reviewer || 'authorised reviewer')}</strong><small>${escapeHTML(report.review_note || 'Evidence reviewed.')}${report.verified_at ? ` · ${formatDate(report.verified_at, true)}` : ''}</small></div>`
      : (reviewable ? `<details class="review-panel"><summary>Review this evidence</summary><label>Reviewer<input data-reviewer placeholder="Name or partner organisation"/></label><label>Review note<textarea data-review-note placeholder="What was checked, and why is this evidence accepted?"></textarea></label><button class="button secondary review-report" type="button" data-review-id="${Number(report.id)}">Verify report</button><small>Prototype local review only; production requires authenticated roles and audit logs.</small></details>` : '');
    return `<article class="report-row">
      <strong>${escapeHTML(report.category.replaceAll('_', ' '))}${report.species ? ` · ${escapeHTML(report.species)}` : ''}</strong>
      <small>${escapeHTML(report.description)}</small>
      <div class="event-meta"><span class="meta-chip severity ${escapeHTML(report.severity)}">${escapeHTML(report.severity)}</span><span class="meta-chip">${escapeHTML(report.observer_type)}</span><span class="meta-chip ${report.verified ? 'verified' : ''}">${report.verified ? 'Verified' : 'Unverified'}</span><span class="meta-chip">${formatDate(report.created_at, true)}</span></div>
      ${reviewDetails}
    </article>`;
  }

  async function reviewReport(button) {
    const row = button.closest('.report-row');
    const reviewer = row?.querySelector('[data-reviewer]')?.value.trim();
    const reviewNote = row?.querySelector('[data-review-note]')?.value.trim();
    if (!reviewer || !reviewNote || reviewNote.length < 3) {
      toast('Add a reviewer and a clear review note before verification.', 'error');
      return;
    }
    button.disabled = true;
    button.textContent = 'Verifying…';
    try {
      const result = await api(`/api/reports/${encodeURIComponent(button.dataset.reviewId)}/review`, {
        method: 'PATCH', body: JSON.stringify({ reviewer, verified: true, review_note: reviewNote }),
      });
      toast(result.governance_note, 'success');
      const reportData = await api(`/api/reports?region=${encodeURIComponent(state.region)}`);
      state.reports = reportData.reports || [];
      state.context = { ...(state.context || {}), human_reports: state.reports };
      state.prediction = await api('/api/predict', { method: 'POST', body: JSON.stringify({ region: state.region, include_reports: true }) });
      renderReports();
      renderPrediction();
      renderInterventions();
      updateMap();
    } catch (error) {
      toast(`Review failed: ${error.message}`, 'error');
      button.disabled = false;
      button.textContent = 'Verify report';
    }
  }

  async function submitReport(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const status = $('#formStatus');
    const data = Object.fromEntries(new FormData(form).entries());
    const payload = {
      region: state.region,
      category: data.category,
      severity: data.severity,
      observer_type: data.observer_type,
      species: data.species?.trim() || null,
      latitude: Number(data.latitude),
      longitude: Number(data.longitude),
      description: data.description.trim(),
      source_note: data.source_note?.trim() || null,
    };
    status.textContent = 'Saving…';
    try {
      const result = await api('/api/reports', { method: 'POST', body: JSON.stringify(payload) });
      status.textContent = 'Saved as unverified evidence.';
      toast(result.verification_note, 'success');
      form.elements.description.value = '';
      form.elements.source_note.value = '';
      const reportData = await api(`/api/reports?region=${encodeURIComponent(state.region)}`);
      state.reports = reportData.reports || [];
      state.context = { ...(state.context || {}), human_reports: state.reports };
      renderReports();
      state.prediction = await api('/api/predict', { method: 'POST', body: JSON.stringify({ region: state.region, include_reports: true }) });
      renderPrediction();
      updateMap();
    } catch (error) {
      status.textContent = 'Could not save report.';
      toast(error.message, 'error');
    }
  }

  function renderInterventions() {
    const list = $('#interventionList');
    if (!list) return;
    const items = state.interventions || [];
    const prediction = state.prediction || {};
    const strongestDriver = (prediction.drivers || [])[0];
    const first = items[0];

    $('#actionHeadline').textContent = first?.name || 'Corroborate the strongest available signal';
    $('#actionRationale').textContent = strongestDriver
      ? `Current leading signal: ${strongestDriver}. ${first?.why || 'Review the evidence with local ecological experts before field action.'}`
      : (first?.why || 'GeoGuard needs at least one available signal before ranking a response pathway.');
    $('#actionNote').textContent = `${state.recovery?.note || 'Conservation authorities and ecological experts decide whether, where and how to act.'}`;

    if (!items.length) {
      list.innerHTML = '<div class="empty-state">No intervention guidance is configured for this scale.</div>';
      return;
    }
    list.innerHTML = items.map((item, index) => {
      const source = item.source || state.sources[item.source_id] || {};
      return `<article class="panel intervention-option ${index === 0 ? 'recommended' : ''}">
        <div class="intervention-rank"><span>${String(index + 1).padStart(2, '0')}</span>${index === 0 ? '<em>Suggested first review</em>' : '<em>Alternative pathway</em>'}</div>
        <div class="intervention-copy"><h3>${escapeHTML(item.name)}</h3><p>${escapeHTML(item.why)}</p></div>
        <dl><div><dt>Target</dt><dd>${escapeHTML(item.target)}</dd></div><div><dt>Review trigger</dt><dd>${escapeHTML(item.trigger)}</dd></div></dl>
        <a class="metric-source" href="${escapeHTML(source.url || '#')}" target="_blank" rel="noreferrer">${escapeHTML(source.publisher || source.name || 'Evidence source')} · ${escapeHTML(source.year || '')} ↗</a>
      </article>`;
    }).join('');
  }

  function renderRecovery() {
    const grid = $('#recoveryMetrics');
    if (!grid) return;
    const recovery = state.recovery || {};
    $('#recoveryStatus').textContent = recovery.status || 'Awaiting a verified project baseline';
    $('#recoveryNote').textContent = recovery.note || 'Comparable observations over time are required before GeoGuard can claim recovery.';
    const metrics = recovery.metrics || [];
    if (!metrics.length) {
      grid.innerHTML = '<div class="empty-state">No recovery framework is configured for this scale.</div>';
      return;
    }
    grid.innerHTML = metrics.map((item, index) => {
      const source = item.source || state.sources[item.source_id] || {};
      return `<article class="panel recovery-metric">
        <div class="recovery-metric-top"><span>${String(index + 1).padStart(2, '0')}</span><em>Awaiting baseline</em></div>
        <h3>${escapeHTML(item.metric)}</h3>
        <p>${escapeHTML(item.method)}</p>
        <div class="baseline-track"><i></i><b>Baseline not yet established</b></div>
        <a class="metric-source" href="${escapeHTML(source.url || '#')}" target="_blank" rel="noreferrer">${escapeHTML(source.publisher || source.name || 'Method source')} · ${escapeHTML(source.year || '')} ↗</a>
      </article>`;
    }).join('');
  }

  function renderModelCard() {
    const grid = $('#modelCardGrid');
    if (!grid) return;
    const card = state.modelCard;
    if (!card) {
      grid.innerHTML = '<div class="empty-state">Model card unavailable.</div>';
      return;
    }
    const inputs = (card.inputs || []).map((input) => `<li><strong>${escapeHTML(input.name)}</strong><span>${Math.round(Number(input.configured_weight || 0) * 100)}% configured weight</span>${input.note ? `<small>${escapeHTML(input.note)}</small>` : ''}</li>`).join('');
    const limitations = (card.limitations || []).map((item) => `<li>${escapeHTML(item)}</li>`).join('');
    const notFor = (card.not_for || []).map((item) => `<li>${escapeHTML(item)}</li>`).join('');
    grid.innerHTML = `<section><span>Intended use</span><p>${escapeHTML(card.intended_use)}</p><strong>Human oversight</strong><p>${escapeHTML(card.human_oversight)}</p></section>
      <section><span>Connected inputs</span><ul class="model-inputs">${inputs}</ul></section>
      <section><span>Not authorised for</span><ul>${notFor}</ul></section>
      <section><span>Known limitations</span><ul>${limitations}</ul><p class="satellite-boundary">${escapeHTML(card.satellite_boundary)}</p></section>`;
  }

  function renderSources() {
    const grid = $('#sourceGrid');
    if (!grid) return;
    const sourceEntries = Object.entries(state.sources || {});
    if (!sourceEntries.length) {
      grid.innerHTML = '<div class="empty-state">Source register unavailable.</div>';
      return;
    }
    const usedIds = new Set([
      ...state.evidence.map((item) => item.source_id),
      'nasa_gibs', 'nasa_eonet', 'open_meteo', 'human_reports', 'gbif', 'iucn_elephant', 'iucn_wild_dog', 'iucn_black_rhino', 'elephant_dieoff', 'iucn_connectivity', 'ser_restoration', 'cbd_communities'
    ]);
    grid.innerHTML = sourceEntries.filter(([id]) => usedIds.has(id)).map(([id, source]) => `<a class="panel source-card" href="${escapeHTML(source.url)}" target="_blank" rel="noreferrer">
      <div class="source-type"><span>${id.startsWith('nasa') || id === 'open_meteo' || id === 'gbif' ? 'Live / service source' : 'Published evidence'}</span><span>↗</span></div>
      <h3>${escapeHTML(source.name)}</h3>
      <p>${escapeHTML(source.publisher)}</p>
      <small>${escapeHTML(source.year)}</small>
    </a>`).join('');
  }

  function initializeMap() {
    if (state.mapReady || !$('#map')) return;
    if (!window.L) {
      $('#map').innerHTML = '<div class="map-fallback"><div class="fallback-globe"><span></span></div><strong>Interactive map requires the Leaflet library</strong><p>The evidence, prediction and report systems remain functional. Connect to the internet and refresh for map tiles.</p></div>';
      return;
    }
    $('#map').innerHTML = '';
    state.map = L.map('map', { zoomControl: true, minZoom: 2, worldCopyJump: true });
    state.mapLayers.street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors', maxZoom: 19,
    });
    state.mapLayers.satellite = null;
    state.mapLayers.reportGroup = L.layerGroup();
    state.mapLayers.eventGroup = L.layerGroup();
    state.mapLayers.street.addTo(state.map);
    state.mapLayers.reportGroup.addTo(state.map);
    state.mapLayers.eventGroup.addTo(state.map);
    state.mapReady = true;
    updateMap();
  }

  function updateMap() {
    if (!state.mapReady || !state.map) return;
    const copy = REGION_COPY[state.region];
    state.map.setView(copy.center, copy.zoom, { animate: true });

    if (state.mapLayers.satellite) {
      state.map.removeLayer(state.mapLayers.satellite);
      state.mapLayers.satellite = null;
    }
    const tileUrl = state.context?.satellite?.tile_url;
    if (tileUrl) {
      state.mapLayers.satellite = L.tileLayer(tileUrl, {
        attribution: 'NASA GIBS / EOSDIS', maxZoom: 9, opacity: .88,
      });
    }

    state.mapLayers.eventGroup.clearLayers();
    state.mapLayers.reportGroup.clearLayers();

    (state.context?.eonet?.events || []).forEach((event) => {
      const icon = L.divIcon({ className: '', html: '<div class="geo-marker"></div>', iconSize: [16, 16], iconAnchor: [8, 8] });
      L.marker([event.latitude, event.longitude], { icon })
        .bindPopup(`<strong>${escapeHTML(event.title)}</strong><br><small>${escapeHTML((event.categories || []).join(', '))}<br>NASA EONET · ${formatDate(event.date)}</small>`)
        .addTo(state.mapLayers.eventGroup);
    });
    (state.reports || []).forEach((report) => {
      const icon = L.divIcon({ className: '', html: '<div class="report-marker"></div>', iconSize: [15, 15], iconAnchor: [8, 8] });
      L.marker([report.latitude, report.longitude], { icon })
        .bindPopup(`<strong>${escapeHTML(report.category.replaceAll('_', ' '))}</strong><br><small>${escapeHTML(report.description)}<br>${report.verified ? 'Verified' : 'Unverified'} human report</small>`)
        .addTo(state.mapLayers.reportGroup);
    });
    applyMapLayer(state.activeLayer);
    setTimeout(() => state.map.invalidateSize(), 100);
  }

  function applyMapLayer(layerName) {
    state.activeLayer = layerName;
    $$('.map-layer-tabs button').forEach((button) => button.classList.toggle('active', button.dataset.layer === layerName));
    if (!state.mapReady) return;
    const { street, satellite, reportGroup, eventGroup } = state.mapLayers;
    if (street && state.map.hasLayer(street)) state.map.removeLayer(street);
    if (satellite && state.map.hasLayer(satellite)) state.map.removeLayer(satellite);
    if (layerName === 'satellite' && satellite) satellite.addTo(state.map);
    else street?.addTo(state.map);
    if (layerName === 'reports') {
      if (!state.map.hasLayer(reportGroup)) reportGroup.addTo(state.map);
      if (state.map.hasLayer(eventGroup)) state.map.removeLayer(eventGroup);
    } else {
      if (!state.map.hasLayer(reportGroup)) reportGroup.addTo(state.map);
      if (!state.map.hasLayer(eventGroup)) eventGroup.addTo(state.map);
    }
  }

  async function loadCaseStudy() {
    try {
      const data = await api('/api/case-study/botswana-2020');
      const output = $('#caseStudyOutput');
      output.innerHTML = `<p class="section-label">${escapeHTML(data.status)}</p><h3>${escapeHTML(data.title)}</h3>
        <div class="case-number">${escapeHTML(data.verified_values[0].value)}</div><p>${escapeHTML(data.verified_values[0].label)} · ${escapeHTML(data.verified_values[1].value)}</p>
        <p>${escapeHTML(data.lesson)}</p><a class="metric-source" href="${escapeHTML(data.sources.elephant_dieoff.url)}" target="_blank" rel="noreferrer">Open peer-reviewed source ↗</a>`;
      switchView('forecast');
      toast('Historical replay opened. It is clearly separated from current alerts.', 'success');
    } catch (error) {
      toast(`Case study unavailable: ${error.message}`, 'error');
    }
  }

  function updateConnectionState(error = null) {
    const orb = $('#systemOrb');
    const title = $('#systemState');
    const detail = $('#systemDetail');
    const banner = $('#connectionBanner');
    const weatherLive = state.context?.weather?.status === 'live';
    const eonetLive = state.context?.eonet?.status === 'live';
    const liveCount = [weatherLive, eonetLive].filter(Boolean).length;

    if (error) {
      orb.className = 'status-orb offline';
      title.textContent = 'Backend issue';
      detail.textContent = error.message;
      banner.classList.add('warning');
      $('strong', banner).textContent = 'Some services could not be reached';
      $('small', banner).textContent = 'Published evidence and the local report backend may still be available.';
      return;
    }
    if (liveCount === 2) {
      orb.className = 'status-orb online';
      title.textContent = 'Live services connected';
      detail.textContent = 'NASA, weather and local backend available';
      banner.classList.remove('warning');
      $('strong', banner).textContent = 'Live data services connected';
      $('small', banner).textContent = 'Satellite imagery, weather, events and human reports are ready.';
    } else {
      orb.className = 'status-orb partial';
      title.textContent = 'Offline-capable mode';
      detail.textContent = `${liveCount}/2 external live APIs connected`;
      banner.classList.add('warning');
      $('strong', banner).textContent = 'Running with limited live connectivity';
      $('small', banner).textContent = 'Static evidence and local reports remain functional; unavailable live data is not simulated.';
    }
  }

  async function healthCheck() {
    try {
      const data = await api('/api/health');
      $('#footerTime').textContent = `Backend UTC ${formatDate(data.time, true)}`;
    } catch (error) {
      $('#footerTime').textContent = 'Backend unavailable';
      updateConnectionState(error);
    }
  }

  function startDemo() {
    state.demoStep = 0;
    $('#demoOverlay').hidden = false;
    applyDemoStep();
  }

  function applyDemoStep() {
    const step = DEMO_STEPS[state.demoStep];
    setRegion(step.region, true).then(() => switchView(step.view));
    $('#demoStep').textContent = `${state.demoStep + 1} / ${DEMO_STEPS.length}`;
    $('#demoTitle').textContent = step.title;
    $('#demoText').textContent = step.text;
    $('#demoNext').textContent = state.demoStep === DEMO_STEPS.length - 1 ? 'Finish' : 'Next';
  }

  function nextDemoStep() {
    if (state.demoStep >= DEMO_STEPS.length - 1) {
      $('#demoOverlay').hidden = true;
      toast('Judge demo complete.', 'success');
      return;
    }
    state.demoStep += 1;
    applyDemoStep();
  }

  function bindEvents() {
    $('#enterPrototype')?.addEventListener('click', () => showApp('botswana'));
    $('#startGuidedDemo')?.addEventListener('click', () => { showApp('global'); setTimeout(startDemo, 350); });
    $$('[data-start-region]').forEach((button) => button.addEventListener('click', () => showApp(button.dataset.startRegion)));
    $$('.nav-item').forEach((button) => button.addEventListener('click', () => switchView(button.dataset.view)));
    $$('[data-goto]').forEach((button) => button.addEventListener('click', () => switchView(button.dataset.goto)));
    $$('.region-switcher button').forEach((button) => button.addEventListener('click', () => setRegion(button.dataset.region)));
    $$('.map-layer-tabs button').forEach((button) => button.addEventListener('click', () => applyMapLayer(button.dataset.layer)));
    $('#refreshData')?.addEventListener('click', () => refreshAll());
    $('#runPrediction')?.addEventListener('click', async () => {
      try {
        setBusy(true);
        state.prediction = await api('/api/predict', { method: 'POST', body: JSON.stringify({ region: state.region, include_reports: true }), timeout: 20000 });
        renderPrediction();
        toast('Prediction recalculated from currently available inputs.', 'success');
      } catch (error) { toast(error.message, 'error'); }
      finally { setBusy(false); }
    });
    $('#loadGbif')?.addEventListener('click', loadGbifCounts);
    $('#reportForm')?.addEventListener('submit', submitReport);
    $('#reportList')?.addEventListener('click', (event) => {
      const button = event.target.closest('.review-report');
      if (button) reviewReport(button);
    });
    $('#loadCaseStudy')?.addEventListener('click', loadCaseStudy);
    $('#exportReport')?.addEventListener('click', () => window.print());
    $('#judgeMode')?.addEventListener('click', startDemo);
    $('#demoNext')?.addEventListener('click', nextDemoStep);
    $('#demoClose')?.addEventListener('click', () => { $('#demoOverlay').hidden = true; });
    $('#hideBanner')?.addEventListener('click', () => { $('#connectionBanner').hidden = true; });
    $('#mobileMenu')?.addEventListener('click', () => $('.sidebar')?.classList.toggle('open'));
    window.addEventListener('hashchange', () => {
      const target = location.hash.replace('#', '');
      if (VIEW_COPY[target]) switchView(target, false);
    });
  }

  async function init() {
    bindEvents();
    await healthCheck();
    const target = location.hash.replace('#', '');
    if (VIEW_COPY[target]) state.view = target;
  }

  document.addEventListener('DOMContentLoaded', init);
})();
