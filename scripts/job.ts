import { errorAnnotation } from './annotation.ts';

// Shows each error in GitHub and fails the job.
export function failJob(errors: ReadonlyArray<string>): void {
  for (const error of errors) {
    process.stdout.write(`${errorAnnotation(error)}\n`);
  }
  process.exitCode = 1;
}

// Runs the work of a job. A failed command or request also becomes an annotation.
export async function runJob(work: () => void | Promise<void>): Promise<void> {
  try {
    await work();
  } catch (error) {
    failJob([error instanceof Error ? error.message : String(error)]);
  }
}
