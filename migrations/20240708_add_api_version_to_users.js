exports.up = function(knex) {
  return knex.schema.table('users', table => {
    table.string('api_version', 10).defaultTo('v1');
    table.timestamp('last_login_at');
    table.index('email');
  });
};

exports.down = function(knex) {
  return knex.schema.table('users', table => {
    table.dropColumn('api_version');
    table.dropColumn('last_login_at');
    table.dropIndex('email');
  });
};