import { computeSQS, type SQSBinInput, type SQSParams, type SQSResult } from '../utils/sqs';

export interface SQSWorkerRequest {
  bins: SQSBinInput[];
  params: SQSParams;
}

export interface SQSWorkerResponse {
  type: 'progress' | 'result';
  progress?: number;
  results?: SQSResult[];
}

self.onmessage = (event: MessageEvent<SQSWorkerRequest>) => {
  const { bins, params } = event.data;

  const results = computeSQS(bins, params, (progress) => {
    const msg: SQSWorkerResponse = { type: 'progress', progress: Math.round(progress * 100) };
    self.postMessage(msg);
  });

  const msg: SQSWorkerResponse = { type: 'result', results };
  self.postMessage(msg);
};
