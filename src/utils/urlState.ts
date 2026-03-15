/**
 * URL state serialization for shareable/bookmarkable views.
 *
 * Defaults (omitted from URL when matching):
 *   taxa=Metazoa, count=genera, reso=stage, env=all, show=sampled
 */

export interface URLState {
  taxa: string[];
  count: 'genera' | 'families' | 'orders';
  reso: 'stage' | 'epoch' | 'period';
  env: 'all' | 'marine' | 'terr';
  show: 'sampled' | 'rangethrough';
  rates?: boolean;
  rateMethod?: 'simple' | 'percapita';
  turnover?: boolean;
  smooth?: boolean;
  sqs?: boolean;
  quorum?: number;
  selectedExtinction?: string;
}

const DEFAULTS: URLState = {
  taxa: ['Metazoa'],
  count: 'genera',
  reso: 'stage',
  env: 'all',
  show: 'sampled',
};

export function stateToURL(state: Partial<URLState>): string {
  const params = new URLSearchParams();

  // Taxa
  const taxa = state.taxa ?? DEFAULTS.taxa;
  if (taxa.length > 0 && !(taxa.length === 1 && taxa[0] === 'Metazoa')) {
    params.set('taxa', taxa.join(','));
  }

  // Count
  if (state.count && state.count !== DEFAULTS.count) {
    params.set('count', state.count);
  }

  // Resolution
  if (state.reso && state.reso !== DEFAULTS.reso) {
    params.set('reso', state.reso);
  }

  // Environment
  if (state.env && state.env !== DEFAULTS.env) {
    params.set('env', state.env);
  }

  // Show type
  if (state.show && state.show !== DEFAULTS.show) {
    params.set('show', state.show);
  }

  // Booleans — only include when true
  if (state.rates) params.set('rates', '1');
  if (state.turnover) params.set('turnover', '1');
  if (state.smooth) params.set('smooth', '1');
  if (state.sqs) params.set('sqs', '1');

  // Rate method — only include when non-default and rates are on
  if (state.rates && state.rateMethod && state.rateMethod !== 'simple') {
    params.set('rateMethod', state.rateMethod);
  }

  // Quorum — only include when SQS is on and non-default
  if (state.sqs && state.quorum !== undefined && state.quorum !== 0.5) {
    params.set('quorum', state.quorum.toFixed(1));
  }

  // Selected extinction
  if (state.selectedExtinction) {
    params.set('ext', state.selectedExtinction);
  }

  const str = params.toString();
  return str ? `?${str}` : '';
}

export function urlToState(search: string): Partial<URLState> {
  const params = new URLSearchParams(search);
  const state: Partial<URLState> = {};

  // Taxa
  const taxaStr = params.get('taxa');
  if (taxaStr) {
    state.taxa = taxaStr.split(',').map((t) => t.trim()).filter(Boolean);
  }

  // Count
  const count = params.get('count');
  if (count === 'genera' || count === 'families' || count === 'orders') {
    state.count = count;
  }

  // Resolution
  const reso = params.get('reso');
  if (reso === 'stage' || reso === 'epoch' || reso === 'period') {
    state.reso = reso;
  }

  // Environment
  const env = params.get('env');
  if (env === 'all' || env === 'marine' || env === 'terr') {
    state.env = env;
  }

  // Show type
  const show = params.get('show');
  if (show === 'sampled' || show === 'rangethrough') {
    state.show = show;
  }

  // Booleans
  if (params.get('rates') === '1') state.rates = true;
  if (params.get('turnover') === '1') state.turnover = true;
  if (params.get('smooth') === '1') state.smooth = true;
  if (params.get('sqs') === '1') state.sqs = true;

  // Rate method
  const rm = params.get('rateMethod');
  if (rm === 'simple' || rm === 'percapita') {
    state.rateMethod = rm;
  }

  // Quorum
  const q = params.get('quorum');
  if (q) {
    const parsed = parseFloat(q);
    if (!isNaN(parsed) && parsed >= 0.3 && parsed <= 0.8) {
      state.quorum = parsed;
    }
  }

  // Selected extinction
  const ext = params.get('ext');
  if (ext) {
    state.selectedExtinction = ext;
  }

  return state;
}
