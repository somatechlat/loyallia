# =============================================================================
# Loyallia Frontend — Multi-stage Production Build
# Stage 1: Install dependencies (LYL-L-INFRA-031: npm ci for reproducible builds)
# Stage 2: Build optimized Next.js bundle (standalone output)
# Stage 3: Minimal production runner (~200MB vs ~1.5GB dev)
#
# LYL-L-INFRA-035: Docker layer caching optimized
#   - package.json + package-lock.json copied first (changes rarely)
#   - Source code copied last (changes frequently)
#   - .dockerignore excludes node_modules, .next, .git
# =============================================================================

# --- Stage 1: Dependencies ---
FROM node:22-alpine AS deps
WORKDIR /app

# LYL-L-INFRA-035: Copy only dependency files first for better layer caching
# These change infrequently, so npm ci layer is cached until lockfile changes
COPY package.json package-lock.json* ./
RUN npm install --legacy-peer-deps

# --- Stage: Development ---
FROM deps AS development
WORKDIR /app
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=development
ENV HOST=0.0.0.0
ENV PORT=3000
EXPOSE 3000
CMD ["npm", "run", "dev"]

# --- Stage 2: Builder ---
FROM node:22-alpine AS builder
WORKDIR /app

# LYL-L-INFRA-035: Copy node_modules from deps stage (cached)
COPY --from=deps /app/node_modules ./node_modules

# Copy source code (changes frequently — last for better caching)
COPY . .
RUN rm -f package-lock.json bun.lock
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

# Build-time environment (baked into the JS bundle)
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_QR_SERVICE_URL
ARG NEXT_PUBLIC_WHATSAPP_SHARE_URL
ARG NEXT_PUBLIC_NOMINATIM_URL
ARG NEXT_PUBLIC_NOMINATIM_REVERSE_URL
ARG NEXT_PUBLIC_LEAFLET_ICON_URL
ARG NEXT_PUBLIC_UPGRADE_URL
ARG NEXT_PUBLIC_PARTNER_URL
ARG NEXT_PUBLIC_APP_VERSION
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}
ENV NEXT_PUBLIC_QR_SERVICE_URL=${NEXT_PUBLIC_QR_SERVICE_URL}
ENV NEXT_PUBLIC_WHATSAPP_SHARE_URL=${NEXT_PUBLIC_WHATSAPP_SHARE_URL}
ENV NEXT_PUBLIC_NOMINATIM_URL=${NEXT_PUBLIC_NOMINATIM_URL}
ENV NEXT_PUBLIC_NOMINATIM_REVERSE_URL=${NEXT_PUBLIC_NOMINATIM_REVERSE_URL}
ENV NEXT_PUBLIC_LEAFLET_ICON_URL=${NEXT_PUBLIC_LEAFLET_ICON_URL}
ENV NEXT_PUBLIC_UPGRADE_URL=${NEXT_PUBLIC_UPGRADE_URL}
ENV NEXT_PUBLIC_PARTNER_URL=${NEXT_PUBLIC_PARTNER_URL}
ENV NEXT_PUBLIC_APP_VERSION=${NEXT_PUBLIC_APP_VERSION}

# SERVE-01: next.config.js rewrites reference NEXT_INTERNAL_API_URL, and the
# standalone output freezes the resolved config at BUILD time. Promote it to a
# build input so /api/:path*/ proxies to the in-cluster API (http://api:8000)
# instead of falling back to the host-published address.
ARG NEXT_INTERNAL_API_URL
ENV NEXT_INTERNAL_API_URL=${NEXT_INTERNAL_API_URL}

RUN npm run build

# --- Stage 3: Production Runner ---
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy standalone output (includes server.js + minimal node_modules)
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
