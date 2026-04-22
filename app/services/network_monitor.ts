import Check from '#models/check'
import Outage from '#models/outage'
import { DateTime } from 'luxon'
import configuredSites from '#config/sites'

interface SiteConfig {
  url: string
  name: string
}

export interface SiteResult {
  url: string
  name: string
  status: 'online' | 'offline' | 'slow'
  latency: number | null
  avgLatency: number | null
  statusCode: number | null
  lastCheck: string
  history: (number | null)[]
  uptime: number
  checksTotal: number
  checksUp: number
}

export interface OutageData {
  id: number
  siteName: string
  siteUrl: string
  startedAt: string
  endedAt: string | null
  durationSeconds: number | null
  isActive: boolean
}

export interface MonitorPayload {
  type: 'init' | 'update'
  sites: SiteResult[]
  timestamp: string
  summary: {
    sitesUp: number
    sitesDown: number
    sitesSlow: number
    avgLatency: number
    startedAt: string
  }
  outages: {
    active: OutageData[]
    recent: OutageData[]
    totalCount: number
  }
}

type Listener = (data: string) => void

const SITES: SiteConfig[] = configuredSites

const HISTORY_SIZE = 60
const SLOW_THRESHOLD = 1000
const CHECK_INTERVAL = 3000
const CLEANUP_INTERVAL = 60 * 60 * 1000 // 1h
const RETENTION_HOURS = 72

export class NetworkMonitor {
  private results: Map<string, SiteResult> = new Map()
  private previousStatus: Map<string, string> = new Map()
  private interval: ReturnType<typeof setInterval> | null = null
  private cleanupInterval: ReturnType<typeof setInterval> | null = null
  private listeners: Set<Listener> = new Set()
  private startedAt: string
  private dbReady = false

  constructor() {
    this.startedAt = new Date().toISOString()
    for (const site of SITES) {
      this.results.set(site.url, {
        url: site.url,
        name: site.name,
        status: 'offline',
        latency: null,
        avgLatency: null,
        statusCode: null,
        lastCheck: '',
        history: [],
        uptime: 0,
        checksTotal: 0,
        checksUp: 0,
      })
      this.previousStatus.set(site.url, 'unknown')
    }
  }

  async start(intervalMs = CHECK_INTERVAL) {
    // Close any outages left active from previous runs
    try {
      await Outage.query().where('is_active', true).update({
        is_active: false,
        ended_at: DateTime.now().toSQL(),
      })
      this.dbReady = true
    } catch {
      // DB might not be ready yet on first run
      this.dbReady = false
    }

    this.checkAll()
    this.interval = setInterval(() => this.checkAll(), intervalMs)

    // Cleanup old checks every hour
    this.cleanupOldChecks()
    this.cleanupInterval = setInterval(() => this.cleanupOldChecks(), CLEANUP_INTERVAL)
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval)
      this.interval = null
    }
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval)
      this.cleanupInterval = null
    }
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener)
  }

  unsubscribe(listener: Listener) {
    this.listeners.delete(listener)
  }

  async getPayload(type: 'init' | 'update' = 'init'): Promise<MonitorPayload> {
    const sites = Array.from(this.results.values())
    const onlineSites = sites.filter((s) => s.status === 'online')
    const offlineSites = sites.filter((s) => s.status === 'offline')
    const slowSites = sites.filter((s) => s.status === 'slow')

    const latencies = sites.filter((s) => s.latency !== null).map((s) => s.latency!)
    const avgLatency =
      latencies.length > 0
        ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
        : 0

    let outageData: MonitorPayload['outages'] = { active: [], recent: [], totalCount: 0 }

    if (this.dbReady) {
      try {
        const activeOutages = await Outage.query()
          .where('is_active', true)
          .orderBy('started_at', 'desc')

        const recentOutages = await Outage.query()
          .where('is_active', false)
          .orderBy('started_at', 'desc')
          .limit(50)

        const totalCount = await Outage.query().count('* as total')

        outageData = {
          active: activeOutages.map((o) => ({
            id: o.id,
            siteName: o.siteName,
            siteUrl: o.siteUrl,
            startedAt: o.startedAt.toISO()!,
            endedAt: o.endedAt?.toISO() ?? null,
            durationSeconds: o.durationSeconds,
            isActive: o.isActive,
          })),
          recent: recentOutages.map((o) => ({
            id: o.id,
            siteName: o.siteName,
            siteUrl: o.siteUrl,
            startedAt: o.startedAt.toISO()!,
            endedAt: o.endedAt?.toISO() ?? null,
            durationSeconds: o.durationSeconds,
            isActive: o.isActive,
          })),
          totalCount: Number((totalCount[0] as any).$extras.total) || 0,
        }
      } catch {
        // Silently fail if DB isn't available
      }
    }

    return {
      type,
      sites,
      timestamp: new Date().toISOString(),
      summary: {
        sitesUp: onlineSites.length + slowSites.length,
        sitesDown: offlineSites.length,
        sitesSlow: slowSites.length,
        avgLatency,
        startedAt: this.startedAt,
      },
      outages: outageData,
    }
  }

  private async checkSite(site: SiteConfig): Promise<void> {
    const result = this.results.get(site.url)!
    const previousStatus = this.previousStatus.get(site.url)!
    const start = performance.now()

    try {
      const controller = new AbortController()
      const timeout = globalThis.setTimeout(() => controller.abort(), 10000)

      const response = await fetch(site.url, {
        method: 'HEAD',
        signal: controller.signal,
        redirect: 'follow',
        headers: { 'User-Agent': 'LiveWeb-Monitor/1.0' },
      })

      clearTimeout(timeout)
      const latency = Math.round(performance.now() - start)

      result.latency = latency
      result.statusCode = response.status
      result.status = latency > SLOW_THRESHOLD ? 'slow' : 'online'
      result.checksUp++
    } catch {
      result.latency = null
      result.statusCode = null
      result.status = 'offline'
    }

    result.checksTotal++
    result.lastCheck = new Date().toISOString()
    result.uptime =
      result.checksTotal > 0
        ? Math.round((result.checksUp / result.checksTotal) * 10000) / 100
        : 0

    result.history.push(result.latency)
    if (result.history.length > HISTORY_SIZE) {
      result.history.shift()
    }

    // Compute average latency from history
    const validLatencies = result.history.filter((v): v is number => v !== null)
    result.avgLatency =
      validLatencies.length > 0
        ? Math.round(validLatencies.reduce((a, b) => a + b, 0) / validLatencies.length)
        : null

    // Persist to database
    if (this.dbReady) {
      try {
        // Save check record
        await Check.create({
          siteUrl: site.url,
          siteName: site.name,
          status: result.status,
          latency: result.latency,
          statusCode: result.statusCode,
          checkedAt: DateTime.now(),
        })

        // Track outages: detect state transitions
        const isDown = result.status === 'offline'
        const wasDown = previousStatus === 'offline'

        if (isDown && !wasDown && previousStatus !== 'unknown') {
          // Site just went DOWN - create outage
          await Outage.create({
            siteUrl: site.url,
            siteName: site.name,
            startedAt: DateTime.now(),
            isActive: true,
          })
        } else if (!isDown && wasDown) {
          // Site just came BACK UP - close active outage
          const activeOutage = await Outage.query()
            .where('site_url', site.url)
            .where('is_active', true)
            .orderBy('started_at', 'desc')
            .first()

          if (activeOutage) {
            const now = DateTime.now()
            const duration = Math.round(now.diff(activeOutage.startedAt, 'seconds').seconds)
            activeOutage.endedAt = now
            activeOutage.durationSeconds = duration
            activeOutage.isActive = false
            await activeOutage.save()
          }
        }
      } catch {
        // Don't let DB errors break monitoring
      }
    }

    this.previousStatus.set(site.url, result.status)
  }

  private async checkAll() {
    await Promise.allSettled(SITES.map((site) => this.checkSite(site)))
    this.broadcast()
  }

  private async cleanupOldChecks() {
    if (!this.dbReady) return
    try {
      const cutoff = DateTime.now().minus({ hours: RETENTION_HOURS }).toSQL()
      await Check.query().where('checked_at', '<', cutoff).delete()
    } catch {
      // Don't let cleanup errors break anything
    }
  }

  private async broadcast() {
    const payload = JSON.stringify(await this.getPayload('update'))
    for (const listener of this.listeners) {
      try {
        listener(payload)
      } catch {
        // Ignore errors from individual listeners
      }
    }
  }
}
