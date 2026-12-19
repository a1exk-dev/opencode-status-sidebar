# check:versions compares these pins with .node-version and packageManager in package.json.
ARG NODE_VERSION=26
ARG BUN_VERSION=1.4.4

FROM oven/bun:${BUN_VERSION}-slim AS bun

FROM node:${NODE_VERSION}-slim
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY --chmod=755 dev-entrypoint.sh /usr/local/bin/dev-entrypoint.sh
WORKDIR /app
# Compose mounts a named volume here. The node user must own the directory before the first mount.
RUN mkdir -p /app/node_modules && chown node:node /app /app/node_modules
USER node
ENTRYPOINT ["dev-entrypoint.sh"]
CMD ["bun", "run", "check"]
