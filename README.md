# City Metro Maps
Separate system from the trip planner. Transit data is read live from the planner API through a read-only proxy (`/api/maps/transit/*`); nothing in the planner is modified.

## Deploy
1. `cd worker && wrangler d1 create city-metro-maps` → put the id in `wrangler.toml`
2. `wrangler d1 execute city-metro-maps --remote --file=schema.sql`
3. `wrangler secret put ADMIN_TOKEN` then `wrangler deploy` (route it to maps-api.citymetro.xyz)
4. Deploy `pages/` as a Pages project (maps.citymetro.xyz). Set `MAPS_API` in `pages/js/config.js`.
5. Open `/editor.html`, enter the token, click **Import base** once (copies planner streets + POIs), then edit.

## Editor
Select a road to set type (freeway/highway/6-lane/4-lane/2-lane/service/path), lanes, speed, one-way, walk/bike access, and a shield (type, number, or your own image URL). Draw roads snap to existing points so routes connect. Add businesses with category, address, hours, phone, website.
