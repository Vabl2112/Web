# The image of the web client for the VM (egg-backend docs/adr/0030-staging.md): the standalone server of Next behind nginx, which
# routes /api/v1/ and /media/ itself, so neither EGG_API_ORIGIN nor EGG_MEDIA_ORIGIN is set and the CSP allows images from 'self'.
# The build number cannot come from git here (.git is not in the context): pass it as the build argument EGG_WEB_VERSION, the
# commit time of HEAD in Unix seconds (scripts/build-version.mjs). The deploy reads it back from the label egg.web-version.
#   docker build --build-arg EGG_WEB_VERSION="$(git log -1 --format=%ct)" -t egg-web .
FROM node:24-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG EGG_WEB_VERSION
ENV NEXT_TELEMETRY_DISABLED=1 EGG_WEB_VERSION=${EGG_WEB_VERSION}
RUN pnpm build

FROM node:24-slim
ARG EGG_WEB_VERSION
LABEL egg.web-version="${EGG_WEB_VERSION}" \
      org.opencontainers.image.source="https://github.com/Vabl2112/Web"
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
