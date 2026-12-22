/**
 * Database initialization script.
 * Run once before first start:  npm run init-db
 * Creates the SQLite file, tables, seeds the two teams and an initial campaign.
 */
const { initSchema, DB_PATH, getCurrentCampaign } = require("./db");

initSchema();
const campaign = getCurrentCampaign();

console.log("✅ Database initialized at:", DB_PATH);
console.log("   Teams seeded: Chennai, Mumbai");
console.log(`   Current campaign: #${campaign.id} "${campaign.name}"`);
console.log("   You can now start the server with:  npm start");
