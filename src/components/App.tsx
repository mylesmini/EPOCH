import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { useTimescale } from '../hooks/useTimescale';
import { useMultiDiversity } from '../hooks/useMultiDiversity';
import { Header } from './Header';
import { PresetButtons } from './PresetButtons';
import { CurveLegend } from './CurveLegend';
import { TimescaleAxis } from './TimescaleAxis';
import { DiversityCurve, CHART_MARGIN, type CurveDataset } from './DiversityCurve';
import { RateChart, type RateDataset } from './RateChart';
import { TurnoverChart } from './TurnoverChart';
import { ExtinctionMarkers } from './ExtinctionMarkers';
import { ExtinctionPanel } from './ExtinctionPanel';
import { NarrativePanel } from './NarrativePanel';
import { BinDetail } from './BinDetail';
import { TimelinePlayer } from './TimelinePlayer';
import { Controls } from './Controls';
import { ExportButton } from './ExportButton';
import { LoadingState } from './LoadingState';
import { ErrorBoundary } from './ErrorBoundary';
import { Footer } from './Footer';
import { PRESETS } from '../data/presets';
import { MASS_EXTINCTIONS } from '../data/extinctions';
import { getNarrative } from '../data/narratives';
import type { TaxonPreset } from '../data/presets';
import { computeSelectivity } from '../utils/transform';
import { computePerCapitaRates, smoothRates } from '../utils/rates';
import { exportAsPNG } from '../utils/export';
import { stateToURL, urlToState } from '../utils/urlState';
import { useSQS } from '../hooks/useSQS';
import type { DiversityBin, MassExtinction, TaxonQuery, CURVE_COLORS as CurveColorsType } from '../api/types';
import { CURVE_COLORS } from '../api/types';

const TIME_RANGE: [number, number] = [541, 0];

const COUNT_LABELS: Record<string, string> = {
  genera: 'Genus Diversity',
  families: 'Family Diversity',
  orders: 'Order Diversity',
};

const ENV_LABELS: Record<string, string> = {
  all: '',
  marine: ' (Marine)',
  terr: ' (Terrestrial)',
};

function nextColor(queries: TaxonQuery[]): typeof CurveColorsType[number] {
  const used = new Set(queries.map((q) => q.color));
  return CURVE_COLORS.find((c) => !used.has(c)) ?? CURVE_COLORS[0];
}

function makeTaxonQuery(baseName: string, label: string, color: string): TaxonQuery {
  return { id: crypto.randomUUID(), baseName, label, color };
}

function labelForBaseName(baseName: string): string {
  const preset = PRESETS.find((p) => p.baseName === baseName);
  return preset?.label ?? baseName;
}

function initFromURL(): {
  queries: TaxonQuery[];
  env: 'all' | 'marine' | 'terr';
  count: 'genera' | 'families' | 'orders';
  reso: 'stage' | 'epoch' | 'period';
  rangeThrough: boolean;
  rates: boolean;
  rateMethod: 'simple' | 'percapita';
  turnover: boolean;
  smooth: boolean;
  sqs: boolean;
  quorum: number;
  extinction: string | undefined;
} {
  const parsed = urlToState(window.location.search);
  const taxa = parsed.taxa && parsed.taxa.length > 0 ? parsed.taxa : ['Metazoa'];
  const queries = taxa.map((name, i) =>
    makeTaxonQuery(name, labelForBaseName(name), CURVE_COLORS[i % CURVE_COLORS.length]),
  );
  return {
    queries,
    env: parsed.env ?? 'all',
    count: parsed.count ?? 'genera',
    reso: parsed.reso ?? 'stage',
    rangeThrough: parsed.show === 'rangethrough',
    rates: parsed.rates ?? false,
    rateMethod: parsed.rateMethod ?? 'simple',
    turnover: parsed.turnover ?? false,
    smooth: parsed.smooth ?? false,
    sqs: parsed.sqs ?? false,
    quorum: parsed.quorum ?? 0.5,
    extinction: parsed.selectedExtinction,
  };
}

const INITIAL = initFromURL();

export default function App() {
  const { intervals, isLoading: timescaleLoading, error: timescaleError } = useTimescale();

  // Multi-taxon state
  const [queries, setQueries] = useState<TaxonQuery[]>(INITIAL.queries);
  const [envFilter, setEnvFilter] = useState<'all' | 'marine' | 'terr'>(INITIAL.env);
  const [count, setCount] = useState<'genera' | 'families' | 'orders'>(INITIAL.count);
  const [reso, setReso] = useState<'stage' | 'epoch' | 'period'>(INITIAL.reso);
  const [showRangeThrough, setShowRangeThrough] = useState(INITIAL.rangeThrough);
  const [compareMode, setCompareMode] = useState(INITIAL.queries.length > 1);
  const [selectedExtinction, setSelectedExtinction] = useState<MassExtinction | null>(() => {
    if (!INITIAL.extinction) return null;
    return MASS_EXTINCTIONS.find((e) => e.name === INITIAL.extinction) ?? null;
  });
  const [showRates, setShowRates] = useState(INITIAL.rates);
  const [rateMethod, setRateMethod] = useState<'simple' | 'percapita'>(INITIAL.rateMethod);
  const [showTurnover, setShowTurnover] = useState(INITIAL.turnover);
  const [showSQS, setShowSQS] = useState(INITIAL.sqs);
  const [sqsQuorum, setSqsQuorum] = useState(INITIAL.quorum);
  const [smoothRatesEnabled, setSmoothRatesEnabled] = useState(INITIAL.smooth);
  const [selectedBin, setSelectedBin] = useState<DiversityBin | null>(null);
  const [timelinePosition, setTimelinePosition] = useState<number | null>(null);
  const [pulsingExtinction, setPulsingExtinction] = useState<string | null>(null);
  const [showNarrative, setShowNarrative] = useState<string | null>(null);

  const entries = useMultiDiversity(queries, count, reso, envFilter);

  // SQS — only for first query
  const sqsBaseName = showSQS ? queries[0]?.baseName ?? null : null;
  const sqsEnvtype = envFilter === 'all' ? undefined : (envFilter as 'marine' | 'terr');
  const { sqsData, isComputing: sqsComputing, progress: sqsProgress, error: sqsError } = useSQS(
    sqsBaseName,
    sqsEnvtype,
    sqsQuorum,
  );

  const handleCancelSQS = useCallback(() => {
    setShowSQS(false);
  }, []);

  // Timeline playback handlers
  const handleExtinctionReached = useCallback((ext: MassExtinction) => {
    setPulsingExtinction(ext.name);
    setSelectedExtinction(ext);
    setShowNarrative(ext.name);
    setTimeout(() => setPulsingExtinction(null), 1500);
  }, []);

  const handleLearnMore = useCallback(() => {
    if (selectedExtinction) setShowNarrative(selectedExtinction.name);
  }, [selectedExtinction]);

  const handleTimelineBinHighlight = useCallback((bin: DiversityBin | null) => {
    if (bin) setSelectedBin(bin);
  }, []);


  const sqsColor = useMemo(() => {
    const baseColor = queries[0]?.color ?? '#60a5fa';
    return d3.color(baseColor)?.brighter(0.5)?.toString() ?? baseColor;
  }, [queries]);

  // Chart dimensions
  const containerRef = useRef<HTMLDivElement>(null);
  const chartExportRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [chartHeight, setChartHeight] = useState(400);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((es) => {
      for (const entry of es) setWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    function updateHeight() {
      const vh = window.innerHeight;
      setChartHeight(window.innerWidth < 768 ? Math.min(300, vh * 0.4) : Math.min(400, vh * 0.5));
    }
    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  const timeScale = useMemo(() => {
    if (width <= 0) return null;
    return d3.scaleLinear()
      .domain(TIME_RANGE)
      .range([CHART_MARGIN.left, width - CHART_MARGIN.right]);
  }, [width]);

  // --- URL state sync (debounced) ---
  const urlTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPopstateRef = useRef(false);

  useEffect(() => {
    if (isPopstateRef.current) {
      isPopstateRef.current = false;
      return;
    }
    if (urlTimerRef.current) clearTimeout(urlTimerRef.current);
    urlTimerRef.current = setTimeout(() => {
      const url = stateToURL({
        taxa: queries.map((q) => q.baseName),
        count,
        reso,
        env: envFilter,
        show: showRangeThrough ? 'rangethrough' : 'sampled',
        rates: showRates || undefined,
        rateMethod: showRates ? rateMethod : undefined,
        turnover: (showRates && showTurnover) || undefined,
        smooth: (showRates && smoothRatesEnabled) || undefined,
        sqs: showSQS || undefined,
        quorum: showSQS ? sqsQuorum : undefined,
        selectedExtinction: selectedExtinction?.name,
      });
      const newUrl = window.location.pathname + url;
      if (newUrl !== window.location.pathname + window.location.search) {
        window.history.replaceState(null, '', newUrl);
      }
    }, 500);
    return () => { if (urlTimerRef.current) clearTimeout(urlTimerRef.current); };
  }, [queries, count, reso, envFilter, showRangeThrough, showRates, rateMethod, showTurnover, smoothRatesEnabled, showSQS, sqsQuorum, selectedExtinction]);

  // --- Popstate (browser back/forward) ---
  useEffect(() => {
    function handlePopstate() {
      isPopstateRef.current = true;
      const parsed = urlToState(window.location.search);
      if (parsed.taxa && parsed.taxa.length > 0) {
        setQueries(parsed.taxa.map((name, i) =>
          makeTaxonQuery(name, labelForBaseName(name), CURVE_COLORS[i % CURVE_COLORS.length]),
        ));
      }
      if (parsed.count) setCount(parsed.count);
      if (parsed.reso) setReso(parsed.reso);
      if (parsed.env) setEnvFilter(parsed.env);
      setShowRangeThrough(parsed.show === 'rangethrough');
      setShowRates(parsed.rates ?? false);
      if (parsed.rateMethod) setRateMethod(parsed.rateMethod);
      setShowTurnover(parsed.turnover ?? false);
      setSmoothRatesEnabled(parsed.smooth ?? false);
      setShowSQS(parsed.sqs ?? false);
      if (parsed.quorum !== undefined) setSqsQuorum(parsed.quorum);
      if (parsed.selectedExtinction) {
        const ext = MASS_EXTINCTIONS.find((e) => e.name === parsed.selectedExtinction);
        setSelectedExtinction(ext ?? null);
      } else {
        setSelectedExtinction(null);
      }
    }
    window.addEventListener('popstate', handlePopstate);
    return () => window.removeEventListener('popstate', handlePopstate);
  }, []);

  // --- Share button handler ---
  const [shareCopied, setShareCopied] = useState(false);
  const handleShare = useCallback(async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'EPOCH', url });
        return;
      } catch { /* user cancelled or unsupported, fall through to clipboard */ }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2000);
  }, []);

  // --- Keyboard shortcuts ---
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey;
      // Ctrl/Cmd + Shift + S: Quick export PNG
      if (mod && e.shiftKey && e.key === 's') {
        e.preventDefault();
        if (chartExportRef.current) {
          exportAsPNG(chartExportRef.current, queries.map((q) => q.label));
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [queries]);

  // --- Handlers ---

  function setTaxon(baseName: string, label: string, env?: 'all' | 'marine' | 'terr') {
    setQueries([makeTaxonQuery(baseName, label, CURVE_COLORS[0])]);
    if (env) setEnvFilter(env);
    setSelectedExtinction(null);
    setSelectedBin(null);
  }

  function addTaxon(baseName: string, label: string) {
    if (queries.length >= 4) return;
    if (queries.some((q) => q.baseName === baseName)) return;
    setQueries((prev) => [...prev, makeTaxonQuery(baseName, label, nextColor(queries))]);
    setSelectedExtinction(null);
    setSelectedBin(null);
  }

  function removeTaxon(id: string) {
    setQueries((prev) => prev.filter((q) => q.id !== id));
  }

  function handlePresetSelect(preset: TaxonPreset) {
    if (compareMode) {
      const existing = queries.find((q) => q.baseName === preset.baseName);
      if (existing) {
        if (queries.length > 1) removeTaxon(existing.id);
      } else {
        addTaxon(preset.baseName, preset.label);
      }
    } else {
      const env = preset.envtype ?? 'all';
      setTaxon(preset.baseName, preset.label, env as 'all' | 'marine' | 'terr');
    }
  }

  function handleSearchSelect(name: string) {
    const preset = PRESETS.find((p) => p.baseName === name);
    const label = preset?.label ?? name;
    if (compareMode || queries.length > 1) {
      addTaxon(name, label);
    } else {
      setTaxon(name, label);
    }
  }

  const handleToggleCompare = useCallback(() => {
    setCompareMode((prev) => !prev);
  }, []);

  const handleRetry = useCallback(() => {
    setQueries((prev) => prev.map((q) => ({ ...q, id: crypto.randomUUID() })));
  }, []);

  // Reset selected bin when reso changes (bins are different)
  useEffect(() => {
    setSelectedBin(null);
  }, [reso]);

  // Auto-disable SQS when switching to multi-taxon
  useEffect(() => {
    if (queries.length > 1 && showSQS) {
      setShowSQS(false);
    }
  }, [queries.length, showSQS]);

  // --- Derived state ---

  const datasets: CurveDataset[] = entries
    .filter((e) => e.data && e.data.length > 0)
    .map((e) => ({
      data: e.data!,
      color: e.query.color,
      label: e.query.label,
      isQuickLoading: e.isQuickLoading,
    }));

  // Rate datasets: only from entries with full data
  const rateDatasets: RateDataset[] = entries
    .filter((e) => e.data && !e.isLoading && !e.isQuickLoading)
    .map((e) => {
      const raw = computePerCapitaRates(e.data!);
      return {
        rates: smoothRatesEnabled ? smoothRates(raw) : raw,
        color: e.query.color,
        label: e.query.label,
      };
    })
    .filter((d) => d.rates.length > 0);

  // All bins from first dataset for timeline player
  const allBins = useMemo(() => {
    if (datasets.length === 0) return [];
    return datasets[0].data;
  }, [datasets]);

  // Selectivity analysis
  const selectivity = useMemo(() => {
    if (!selectedExtinction || datasets.length === 0) return [];
    return computeSelectivity(
      datasets.map((ds) => ({ data: ds.data, label: ds.label, color: ds.color })),
      selectedExtinction.age,
      showRangeThrough,
    );
  }, [selectedExtinction, datasets, showRangeThrough]);

  const anyLoading = entries.some((e) => e.isLoading && !e.data);
  const anyError = entries.find((e) => e.error && !e.data);
  const allDone = entries.every((e) => !e.isLoading);
  const anyQuickLoading = entries.some((e) => e.isQuickLoading && e.data);
  const loadingIds = new Set(entries.filter((e) => e.isLoading).map((e) => e.query.id));
  const emptyIds = new Set(
    entries
      .filter((e) => !e.isLoading && (!e.data || e.data.length === 0) && !e.error)
      .map((e) => e.query.id),
  );

  const showSkeleton = anyLoading && datasets.length === 0;
  const showError = !!anyError && datasets.length === 0;
  const showEmpty = allDone && datasets.length === 0 && !anyError;
  const showChart = datasets.length > 0;

  // Chart title
  const chartTitle = queries.length === 1
    ? queries[0].label
    : 'Comparative';

  // Era theming — determine era from timeline position or selected bin
  const eraBg = useMemo(() => {
    const focusAge = timelinePosition ?? selectedBin?.mid_age ?? null;
    if (focusAge === null) return '#0a0e17';
    if (focusAge > 252) return '#0a0e1a'; // Paleozoic — cool blue
    if (focusAge > 66) return '#0a1017';  // Mesozoic — green tint
    return '#0e0e17';                     // Cenozoic — warm purple
  }, [timelinePosition, selectedBin]);

  // Dynamic document title
  useEffect(() => {
    const label = queries.length === 1 ? queries[0].label : queries.map((q) => q.label).join(' vs ');
    document.title = `EPOCH — ${label} ${COUNT_LABELS[count]}`;
    return () => { document.title = 'EPOCH — Phanerozoic Biodiversity Explorer'; };
  }, [queries, count]);

  // Narrative data
  const narrativeData = useMemo(() => {
    return showNarrative ? getNarrative(showNarrative) : null;
  }, [showNarrative]);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      minHeight: '100vh',
      background: eraBg,
      transition: 'background 1s ease',
    }}>
      <Header
        onSearchSelect={handleSearchSelect}
        atCapacity={queries.length >= 4}
      />
      <PresetButtons
        queries={queries}
        compareMode={compareMode}
        onSelect={handlePresetSelect}
        onToggleCompare={handleToggleCompare}
      />

      {/* Timeline player */}
      {allBins.length > 0 && (
        <TimelinePlayer
          bins={allBins}
          onBinHighlight={handleTimelineBinHighlight}
          onExtinctionReached={handleExtinctionReached}
          onTimePositionChange={setTimelinePosition}
        />
      )}

      {timescaleError && (
        <div style={{ padding: '8px 24px', background: '#1c1017', borderBottom: '1px solid #3b1a1a' }}>
          <p style={{ color: '#ef4444', fontSize: 13 }}>Error: {timescaleError}</p>
        </div>
      )}

      <main
        ref={containerRef}
        role="main"
        aria-label="Biodiversity chart"
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          background: '#111827',
          margin: '0 16px',
          borderRadius: '8px',
          overflow: 'hidden',
        }}
      >
      <ErrorBoundary>
        {/* Export area — everything inside this div gets captured */}
        <div ref={chartExportRef}>
          {/* Chart title + legend */}
          <div
            data-export="title"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              padding: '10px 14px 0',
              minHeight: 28,
            }}
          >
            <span style={{ color: '#e5e7eb', fontSize: 15, fontWeight: 500 }}>
              {chartTitle}
              <span style={{ color: '#6b7280', fontWeight: 400 }}>
                {ENV_LABELS[envFilter]} &mdash; {COUNT_LABELS[count]}
              </span>
            </span>
            {anyQuickLoading && (
              <span style={{ color: '#6b7280', fontSize: 11 }}>Loading detailed data...</span>
            )}
          </div>

          {/* Curve legend */}
          {queries.length > 0 && (
            <CurveLegend
              queries={queries}
              loadingIds={loadingIds}
              emptyIds={emptyIds}
              onRemove={removeTaxon}
              sqsEnabled={showSQS && !!sqsData}
              sqsQuorum={sqsQuorum}
              sqsColor={sqsColor}
              sqsComputing={sqsComputing}
            />
          )}

          {/* Progress bar (not captured in export since it's transient) */}
          {anyQuickLoading && (
            <div style={{
              height: 2,
              margin: '0 14px',
              background: '#1f2937',
              borderRadius: 1,
              overflow: 'hidden',
            }}>
              <div style={{
                height: '100%',
                width: '40%',
                background: '#60a5fa',
                borderRadius: 1,
                animation: 'progress-slide 1.2s ease-in-out infinite',
              }} />
            </div>
          )}

          {/* Chart content */}
          {width > 0 && (
            <>
              {showSkeleton && (
                <LoadingState type="skeleton" width={width} height={chartHeight} />
              )}
              {showError && (
                <LoadingState type="error" message={anyError.error ?? 'Unknown error'} onRetry={handleRetry} />
              )}
              {showEmpty && (
                <LoadingState type="empty" taxonName={queries[0]?.label ?? 'Unknown'} reso={reso} />
              )}
              {showChart && (
                <DiversityCurve
                  datasets={datasets}
                  timeRange={TIME_RANGE}
                  width={width}
                  height={chartHeight}
                  showRangeThrough={showRangeThrough}
                  countLabel={count}
                  selectedBin={selectedBin}
                  onBinSelect={setSelectedBin}
                  sqsData={showSQS ? sqsData : null}
                  sqsQuorum={sqsQuorum}
                  revealUpTo={timelinePosition}
                >
                  {timeScale && (
                    <ExtinctionMarkers
                      extinctions={MASS_EXTINCTIONS}
                      timeScale={timeScale}
                      chartHeight={chartHeight}
                      onSelect={setSelectedExtinction}
                      selectedExtinction={selectedExtinction}
                      pulsingExtinction={pulsingExtinction}
                    />
                  )}
                </DiversityCurve>
              )}
            </>
          )}

          {/* Rate chart */}
          {showRates && timeScale && width > 0 && (
            <div style={{
              overflow: 'hidden',
              transition: 'max-height 0.3s ease, opacity 0.3s ease',
              maxHeight: rateDatasets.length > 0 ? 200 : 40,
              opacity: 1,
            }}>
              {rateDatasets.length > 0 ? (
                <RateChart
                  datasets={rateDatasets}
                  timeScale={timeScale}
                  width={width}
                  rateMethod={rateMethod}
                />
              ) : (
                <div style={{
                  borderTop: '1px solid #1f2937',
                  padding: '10px 14px',
                  color: '#6b7280',
                  fontSize: 11,
                }}>
                  Loading rate data...
                </div>
              )}
            </div>
          )}

          {/* Turnover chart */}
          {showRates && showTurnover && timeScale && width > 0 && rateDatasets.length > 0 && (
            <TurnoverChart
              datasets={rateDatasets}
              timeScale={timeScale}
              width={width}
            />
          )}

          {/* Timescale axis */}
          {timescaleLoading && (
            <div style={{
              height: 62,
              background: 'linear-gradient(90deg, #1f2937 25%, #293548 50%, #1f2937 75%)',
              backgroundSize: '200% 100%',
              animation: 'shimmer 1.5s infinite',
            }} />
          )}
          {intervals && width > 0 && (
            <TimescaleAxis width={width} intervals={intervals.byLevel} timeRange={TIME_RANGE} />
          )}
        </div>
        {/* End export area */}
      </ErrorBoundary>
      </main>

      {/* Controls bar */}
      <div style={{ margin: '0 16px' }}>
        <Controls
          showRangeThrough={showRangeThrough}
          onToggleDiversityType={setShowRangeThrough}
          count={count}
          onCountChange={setCount}
          reso={reso}
          onResoChange={setReso}
          showRates={showRates}
          onToggleRates={setShowRates}
          envFilter={envFilter}
          onEnvFilterChange={setEnvFilter}
          rateMethod={rateMethod}
          onRateMethodChange={setRateMethod}
          showTurnover={showTurnover}
          onToggleTurnover={setShowTurnover}
          showSQS={showSQS}
          onToggleSQS={setShowSQS}
          sqsQuorum={sqsQuorum}
          onQuorumChange={setSqsQuorum}
          sqsProgress={sqsProgress}
          sqsComputing={sqsComputing}
          sqsError={sqsError}
          multiTaxon={queries.length > 1}
          onCancelSQS={handleCancelSQS}
          smoothRates={smoothRatesEnabled}
          onToggleSmoothRates={setSmoothRatesEnabled}
        >
          <ExportButton
            chartContainerRef={chartExportRef}
            taxonLabels={queries.map((q) => q.label)}
            datasets={datasets.map((d) => ({ label: d.label, data: d.data }))}
            rateDatasets={rateDatasets.map((d) => ({ label: d.label, rates: d.rates }))}
            rateMethod={rateMethod}
            sqsData={sqsData}
            sqsQuorum={sqsQuorum}
            showSQS={showSQS}
          />
          <button
            onClick={handleShare}
            title="Copy shareable link"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: '5px 10px',
              borderRadius: 6,
              border: shareCopied ? '1px solid #22c55e' : '1px solid #374151',
              background: shareCopied ? 'rgba(34, 197, 94, 0.15)' : '#1f2937',
              color: shareCopied ? '#22c55e' : '#e5e7eb',
              fontSize: 12,
              cursor: 'pointer',
              transition: 'all 0.15s',
              whiteSpace: 'nowrap',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path
                d="M5 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM13 2a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM13 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM5 6l4-3M5 6l4 5"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
            {shareCopied ? 'Copied!' : 'Share'}
          </button>
        </Controls>
      </div>

      {/* Extinction detail panel */}
      <ExtinctionPanel
        extinction={selectedExtinction}
        onClose={() => setSelectedExtinction(null)}
        selectivity={selectivity}
        onLearnMore={handleLearnMore}
      />

      {/* Narrative overlay */}
      <NarrativePanel
        narrative={narrativeData}
        onClose={() => setShowNarrative(null)}
      />

      {/* Bin detail panel */}
      {selectedBin && (
        <BinDetail
          bin={selectedBin}
          queries={queries}
          envFilter={envFilter}
          showRangeThrough={showRangeThrough}
          onClose={() => setSelectedBin(null)}
        />
      )}

      <Footer />

      <style>{`
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        @keyframes progress-slide {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(350%); }
        }
      `}</style>
    </div>
  );
}
