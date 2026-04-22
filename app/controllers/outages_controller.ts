import type { HttpContext } from '@adonisjs/core/http'
import Outage from '#models/outage'

export default class OutagesController {
  async index({ request, response }: HttpContext) {
    const page = request.input('page', 1)
    const limit = request.input('limit', 50)
    const siteUrl = request.input('site_url')
    const onlyActive = request.input('active')

    let query = Outage.query().orderBy('started_at', 'desc')

    if (siteUrl) {
      query = query.where('site_url', siteUrl)
    }

    if (onlyActive === 'true') {
      query = query.where('is_active', true)
    }

    const outages = await query.paginate(page, limit)
    return response.json(outages)
  }

  async report({ request, view }: HttpContext) {
    const startDate = request.input('start')
    const endDate = request.input('end')

    let query = Outage.query().orderBy('started_at', 'desc')

    if (startDate) {
      query = query.where('started_at', '>=', startDate)
    }
    if (endDate) {
      query = query.where('started_at', '<=', endDate + 'T23:59:59')
    }

    const outages = await query

    const grouped: Record<string, { siteName: string; outages: any[]; totalDowntime: number }> = {}

    const serialized = outages.map((o) => ({
      id: o.id,
      siteName: o.siteName,
      siteUrl: o.siteUrl,
      startedAt: o.startedAt.toISO(),
      endedAt: o.endedAt?.toISO() ?? null,
      durationSeconds: o.durationSeconds,
      isActive: o.isActive,
    }))

    for (const outage of serialized) {
      if (!grouped[outage.siteUrl]) {
        grouped[outage.siteUrl] = { siteName: outage.siteName, outages: [], totalDowntime: 0 }
      }
      grouped[outage.siteUrl].outages.push(outage)
      if (outage.durationSeconds) {
        grouped[outage.siteUrl].totalDowntime += outage.durationSeconds
      }
    }

    return view.render('pages/report', {
      outages: serialized,
      grouped,
      totalOutages: serialized.length,
      periodStart: startDate || '',
      periodEnd: endDate || '',
    })
  }

  async exportExcel({ request, response }: HttpContext) {
    const ExcelJS = await import('exceljs')
    const startDate = request.input('start')
    const endDate = request.input('end')

    let query = Outage.query().orderBy('started_at', 'desc')

    if (startDate) {
      query = query.where('started_at', '>=', startDate)
    }
    if (endDate) {
      query = query.where('started_at', '<=', endDate + 'T23:59:59')
    }

    const outages = await query

    const WorkbookClass = ExcelJS.default?.Workbook ?? ExcelJS.Workbook
    const workbook = new WorkbookClass()
    workbook.creator = 'LiveWeb Monitor'
    workbook.created = new Date()

    // Sheet 1: All outages
    const sheet = workbook.addWorksheet('Quedas')

    sheet.columns = [
      { header: 'Site', key: 'site', width: 20 },
      { header: 'URL', key: 'url', width: 35 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Início', key: 'start', width: 22 },
      { header: 'Fim', key: 'end', width: 22 },
      { header: 'Duração (segundos)', key: 'duration', width: 18 },
      { header: 'Duração (legível)', key: 'durationText', width: 18 },
    ]

    // Style header row
    const headerRow = sheet.getRow(1)
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E40AF' },
    }
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' }

    for (const outage of outages) {
      const durSec = outage.durationSeconds
      let durText = 'Em andamento'
      if (durSec != null) {
        if (durSec < 60) durText = `${durSec}s`
        else if (durSec < 3600) durText = `${Math.floor(durSec / 60)}min ${durSec % 60}s`
        else durText = `${Math.floor(durSec / 3600)}h ${Math.floor((durSec % 3600) / 60)}min`
      }

      const row = sheet.addRow({
        site: outage.siteName,
        url: outage.siteUrl,
        status: outage.isActive ? 'Em queda' : 'Resolvida',
        start: outage.startedAt.toFormat('dd/MM/yyyy HH:mm:ss'),
        end: outage.endedAt ? outage.endedAt.toFormat('dd/MM/yyyy HH:mm:ss') : '—',
        duration: durSec ?? '',
        durationText: durText,
      })

      // Highlight active outages in red
      if (outage.isActive) {
        row.eachCell((cell) => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFFEE2E2' },
          }
          cell.font = { color: { argb: 'FFDC2626' } }
        })
      }
    }

    // Sheet 2: Summary by site
    const summarySheet = workbook.addWorksheet('Resumo por Site')

    summarySheet.columns = [
      { header: 'Site', key: 'site', width: 20 },
      { header: 'URL', key: 'url', width: 35 },
      { header: 'Número de Quedas', key: 'count', width: 18 },
      { header: 'Tempo Total Offline (s)', key: 'totalSeconds', width: 22 },
      { header: 'Tempo Total Offline', key: 'totalText', width: 22 },
    ]

    const summaryHeader = summarySheet.getRow(1)
    summaryHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    summaryHeader.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E40AF' },
    }
    summaryHeader.alignment = { vertical: 'middle', horizontal: 'center' }

    // Group outages by site
    const grouped: Record<string, { siteName: string; count: number; totalSeconds: number }> = {}
    for (const o of outages) {
      if (!grouped[o.siteUrl]) {
        grouped[o.siteUrl] = { siteName: o.siteName, count: 0, totalSeconds: 0 }
      }
      grouped[o.siteUrl].count++
      if (o.durationSeconds) {
        grouped[o.siteUrl].totalSeconds += o.durationSeconds
      }
    }

    for (const [url, data] of Object.entries(grouped)) {
      const s = data.totalSeconds
      let totalText = '0s'
      if (s < 60) totalText = `${s}s`
      else if (s < 3600) totalText = `${Math.floor(s / 60)}min ${s % 60}s`
      else totalText = `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}min`

      summarySheet.addRow({
        site: data.siteName,
        url: url,
        count: data.count,
        totalSeconds: s,
        totalText: totalText,
      })
    }

    // Auto-filter on both sheets
    sheet.autoFilter = { from: 'A1', to: `G${outages.length + 1}` }
    summarySheet.autoFilter = { from: 'A1', to: `E${Object.keys(grouped).length + 1}` }

    // Generate buffer and send
    const buffer = await workbook.xlsx.writeBuffer()

    const now = new Date()
    const filename = `liveweb-relatorio-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}.xlsx`

    response.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    response.header('Content-Disposition', `attachment; filename="${filename}"`)
    response.send(buffer)
  }
}
