const { DatabaseSync } = require("node:sqlite");
const { Client } = require("pg");
require("@next/env").loadEnvConfig(process.cwd(),true);

async function audit(){
  const db = new DatabaseSync(process.env.PLACE_DIRECTORY_PATH || "backups/geo-world/places.sqlite",{readOnly:true});
  const pg = new Client({connectionString:process.env.DATABASE_URL});
  try{
    await pg.connect();
    const mapping = await pg.query(`SELECT 'IN.'||s."lgdCode"||'.'||d."lgdCode" as code,d.name,s.name as state
      FROM "GeoDistrict" d JOIN "GeoState" s ON d."stateId"=s.id WHERE d."isActive" AND s."isActive"`);
    const districts = db.prepare("SELECT * FROM areas WHERE state LIKE 'IN.%'").all();
    const live = new Set(mapping.rows.map(d=>d.code));
    const lgd = new Set(districts.map(d=>d.code));
    const missing = districts.filter(d=>!live.has(d.code));
    const unknown = mapping.rows.filter(d=>!lgd.has(d.code));
    const orphaned = db.prepare(`SELECT count(*) n FROM places p LEFT JOIN areas a ON a.code=p.area
      LEFT JOIN states s ON s.code=a.state LEFT JOIN countries c ON c.code=s.country WHERE c.code IS NULL`).get().n;
    const summary = db.prepare(`SELECT CASE WHEN area LIKE 'IN.%' THEN 'India' ELSE 'Overseas' END scope,
      count(*) places,count(distinct area) districtsWithPlaces FROM places GROUP BY scope`).all();
    const ambiguous = db.prepare("SELECT count(*) n FROM areas WHERE name=''").get().n;
    console.log({districts:districts.length,matched:districts.length-missing.length,missing,unknown,orphaned,summary,unnamedAreas:ambiguous});
    if (missing.length || unknown.length || orphaned || live.size!==mapping.rows.length) process.exitCode=1;
  } finally {
    db.close();
    await pg.end();
  }
}
audit().catch(e=>{console.error(e.message);process.exitCode=1;});
