import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'checks'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('site_url').notNullable()
      table.string('site_name').notNullable()
      table.string('status').notNullable() // 'online' | 'offline' | 'slow'
      table.integer('latency').nullable()
      table.integer('status_code').nullable()
      table.timestamp('checked_at').notNullable()

      table.index(['site_url', 'checked_at'])
      table.index(['checked_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
