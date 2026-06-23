# ---------------------------------------------------------------------------
# Base multi-stage Dockerfile template for a single microservice.
#
# Usage (from the repo root):
#   docker build \
#     --build-arg SERVICE=auth-service \
#     -f docker/Dockerfile -t social/auth-service .
#
# The template builds the pnpm workspace, prunes to the target service, and
# produces a slim production runtime image that runs as a non-root user.
# ---------------------------------------------------------------------------
ARG NODE_VERSION=20

# --- Stage 1: base — enable pnpm via corepack ------------------------------
FROM node:${NODE_VERSION}-bookworm-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /app

# --- Stage 2: deps — install workspace dependencies (cached) ---------------
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages ./packages
COPY services ./services
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

# --- Stage 3: build — compile the whole workspace --------------------------
FROM deps AS build
ARG SERVICE
COPY . .
RUN pnpm --filter "${SERVICE}..." run build

# --- Stage 4: runtime — slim production image ------------------------------
FROM base AS runtime
ARG SERVICE
ENV NODE_ENV=production
ENV SERVICE=${SERVICE}

# Run as the unprivileged "node" user shipped with the base image.
USER node

COPY --chown=node:node --from=build /app/node_modules ./node_modules
COPY --chown=node:node --from=build /app/packages ./packages
COPY --chown=node:node --from=build /app/services/${SERVICE} ./services/${SERVICE}

WORKDIR /app/services/${SERVICE}

# Each service exposes a /health and /ready probe (Requirement 19.8).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:'+(process.env.PORT||3000)+'/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

EXPOSE 3000
CMD ["node", "dist/main.js"]
