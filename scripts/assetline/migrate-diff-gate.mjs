// CI gate (review fix D-067). Reads the SQL printed by `prisma migrate diff` (migrated database -> prisma/schema) on stdin
// and exits 1 if any statement names an assetline table: the hand-written migration (D-034) and the schema disagree.
// The billing DROPs (D-019) are expected and pass. Node stdlib only.
const TABLES = ['Person', 'Item', 'Brief', 'ReviewRound', 'ReviewComment', 'StageEvent'];
let sql = '';
for await (const chunk of process.stdin) sql += chunk;
process.stdout.write(sql);
const hits = TABLES.filter((t) => sql.includes(`"${t}"`));
if (hits.length) {
  console.error(`assetline: prisma/schema and the migrated database disagree on ${hits.join(', ')} (D-034, D-067).`);
  process.exit(1);
}
console.error('assetline: no difference for the six assetline tables.');
