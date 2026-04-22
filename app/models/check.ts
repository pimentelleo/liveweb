import { BaseModel, column } from '@adonisjs/lucid/orm'
import { DateTime } from 'luxon'

export default class Check extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare siteUrl: string

  @column()
  declare siteName: string

  @column()
  declare status: 'online' | 'offline' | 'slow'

  @column()
  declare latency: number | null

  @column()
  declare statusCode: number | null

  @column.dateTime()
  declare checkedAt: DateTime
}
