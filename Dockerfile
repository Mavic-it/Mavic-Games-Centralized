FROM oven/bun:1.4.5 AS bun
FROM node:24.22.3-bookworm-slim AS build
# Prisma detects the system OpenSSL version during install and client generation.
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile && bun run db:generate && bun run build

# Use PostgreSQL's own client tools so pg_dump and pg_restore match the database.
FROM postgres:18.7-bookworm AS runtime
COPY --from=build /usr/local/bin/node /usr/local/bin/bun /usr/local/bin/
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json /app/prisma.config.ts ./
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/web/dist ./apps/web/dist
COPY --from=build /app/scripts/deployment-database.mjs ./scripts/
ENV NODE_ENV=production PG_BIN=/usr/lib/postgresql/18/bin
ENTRYPOINT []
USER postgres
# Verify the Bookworm Prisma engine and PostgreSQL clients in the final image.
RUN engine="$(find node_modules -type f -name 'schema-engine-*-openssl-3.0.x' -print -quit)" \
    && test -n "$engine" \
    && "$engine" --version \
    && "$PG_BIN/pg_dump" --version \
    && "$PG_BIN/pg_restore" --version
EXPOSE 4000
CMD ["node", "apps/api/dist/index.js"]
