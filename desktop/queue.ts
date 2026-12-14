import type { Job, Plan, QueueReport, TaskProgress } from '../src/model'
import { Runner } from './runtime'

// Plan just before each task so that a previous output is included in conflict checks.
export class ExportQueue {
  private running = false
  private cancelled = false
  constructor(private runner = new Runner()) {}
  get active() {
    return this.running
  }
  cancel() {
    this.cancelled = true
    this.runner.cancel()
  }
  async run(
    exe: string,
    jobs: Job[],
    plan: (job: Job) => Promise<Plan>,
    update: (p: TaskProgress) => void
  ) {
    if (this.running) throw Error('已有任务正在运行')
    this.running = true
    this.cancelled = false
    const report: QueueReport = { succeeded: 0, outputs: [], failures: [], cancelled: false }
    try {
      for (const [index, job] of jobs.entries()) {
        if (this.cancelled) break
        const current = { input: job.input, index, total: jobs.length }
        try {
          const operation = await plan(job)
          if (this.cancelled) break
          update({ ...current, percent: 0, command: operation.command })
          const files = await this.runner.start(exe, operation, (percent) =>
            update({ ...current, percent })
          )
          report.outputs.push(...files)
          report.succeeded++
        } catch (error) {
          if (this.cancelled) break
          report.failures.push({
            input: job.input,
            message: error instanceof Error ? error.message : String(error),
          })
        }
        update({ ...current, percent: 100 })
      }
      report.cancelled = this.cancelled && report.succeeded + report.failures.length < jobs.length
      return report
    } finally {
      this.running = false
    }
  }
}
