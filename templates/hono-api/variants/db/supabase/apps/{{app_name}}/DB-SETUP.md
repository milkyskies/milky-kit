# DB setup — Supabase + Hyperdrive (Postgres)

Local development runs against the Postgres container from `modules/postgres`. Production runs against Supabase, fronted by Cloudflare Hyperdrive.

## Local development

```bash
# 1. From the project root, start Postgres and wait until it accepts connections.
docker compose up -d --wait

# 2. From apps/{{app_name}}, copy the env file.
cp .env.example .env

# 3. Generate and apply migrations to the local database.
pnpm db:generate
pnpm db:migrate

# 4. Run the API. Hyperdrive uses `localConnectionString` from wrangler.jsonc.
pnpm dev
```

`docker compose down` stops the server. Data persists in the `postgres-data` volume, and `docker compose down -v` deletes the volume.

The local image `pgvector/pgvector:pg18` does not include PostGIS. To use PostGIS locally, set `image: postgis/postgis:18-3.6` and `platform: linux/amd64` in `docker-compose.yml` (the image is published for amd64 only), then run `docker compose down -v` and start again.

## Production setup (Supabase)

### 1. Create the Supabase project

1. Go to https://supabase.com → "New project"
2. Region: **Tokyo (ap-northeast-1)**
3. Save the database password somewhere safe
4. Wait for provisioning (~1 min)

### 2. Enable PostGIS (only for geospatial columns)

In the Supabase dashboard → SQL Editor → run:

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
```

### 3. Two connection strings

Click **Connect** at the top of the Supabase dashboard and copy both strings.

| Connection     | Host and port                                   | Username         | Use for                                                                                                             |
| -------------- | ----------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| Direct         | `db.<ref>.supabase.co:5432`                     | `postgres`       | Hyperdrive. Cloudflare requires the direct string because Hyperdrive does its own pooling.                          |
| Session pooler | `aws-<index>-<region>.pooler.supabase.com:5432` | `postgres.<ref>` | Migrations from your machine. The direct host is IPv6 only without the IPv4 add-on, and the pooler answers on IPv4. |

### 4. Apply migrations to production

```bash
DATABASE_URL="postgres://postgres.<ref>:<password>@aws-<index>-<region>.pooler.supabase.com:5432/postgres" \
  pnpm db:migrate
```

### 5. Wire up Cloudflare Hyperdrive

Use the direct string:

```bash
pnpm wrangler hyperdrive create {{project_name}}-db \
  --connection-string="postgres://postgres:<password>@db.<ref>.supabase.co:5432/postgres"
```

Wrangler prints a Hyperdrive ID. Replace the `id` placeholder in `wrangler.jsonc` with the printed ID.

To change the connection string of an existing Hyperdrive:

```bash
pnpm wrangler hyperdrive update <id> \
  --connection-string="postgres://postgres:<password>@db.<ref>.supabase.co:5432/postgres"
```

### 6. Deploy the Worker

```bash
pnpm deploy
```

The Worker reads from `c.env.HYPERDRIVE.connectionString` automatically — no other config.

## Working with PostGIS in Drizzle

PostGIS columns aren't first-class in Drizzle. Use `customType` or `sql` template literals:

```ts
import { customType, pgTable, text } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

const point = customType<{ data: string; driverData: string }>({
	dataType: () => "geometry(Point, 4326)",
})

export const places = pgTable("places", {
	id: text("id").primaryKey(),
	name: text("name").notNull(),
	location: point("location").notNull(),
})

// Insert with WKT
await db.insert(places).values({
	id: "abc",
	name: "Tokyo Station",
	location: "POINT(139.7670 35.6812)",
})

// Distance query
await db.execute(sql`
	SELECT id, name,
		ST_Distance(location::geography, ST_MakePoint(${lng}, ${lat})::geography) AS meters
	FROM places
	ORDER BY meters ASC
	LIMIT 20
`)
```

## Troubleshooting

| Problem                                                          | Fix                                                                                  |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `connection refused` locally                                     | Run `docker compose ps` and `docker compose logs postgres` from the project root     |
| `extension "postgis" is not available`                           | Local: switch the image as described under Local development. Production: run step 2 |
| Hyperdrive returns stale connection                              | `wrangler hyperdrive update <id> --connection-string="..."` after rotating password  |
| Slow first query in prod                                         | Hyperdrive is warming a connection; subsequent queries are fast                      |
| Database routes hang, or the log shows `Network connection lost` | Check that Hyperdrive points at the direct string from step 5, not at a pooler       |
