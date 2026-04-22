import { BaseModel, column } from '@adonisjs/lucid/orm'
import { DateTime } from 'luxon'

export default class Outage extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare siteUrl: string

  @column()
  declare siteName: string

  @column.dateTime()
  declare startedAt: DateTime

  @column.dateTime()
  declare endedAt: DateTime | null

  @column()
  declare durationSeconds: number | null

  @column()
  declare isActive: boolean
}
