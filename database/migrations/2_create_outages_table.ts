import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'outages'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('site_url').notNullable()
      table.string('site_name').notNullable()
      table.timestamp('started_at').notNullable()
      table.timestamp('ended_at').nullable()
      table.integer('duration_seconds').nullable()
      table.boolean('is_active').defaultTo(true)

      table.index(['site_url', 'started_at'])
      table.index(['is_active'])
      table.index(['started_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
