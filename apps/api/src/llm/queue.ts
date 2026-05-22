let queue: Promise<void> = Promise.resolve();
let queuedJobs = 0;
let activeJob = false;

export function enqueueOllamaJob<T>(job: () => Promise<T>): Promise<T> {
  queuedJobs += 1;

  const run = queue.then(async () => {
    queuedJobs -= 1;
    activeJob = true;
    try {
      return await job();
    } finally {
      activeJob = false;
    }
  });

  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export function getOllamaQueueDepth(): number {
  return queuedJobs + (activeJob ? 1 : 0);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
