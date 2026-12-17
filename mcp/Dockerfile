# Chitanion MCP over HTTP, for Cloud Run (docs/runbooks/chitanion-remote.md).
# Build context: mcp/, after `npm run stage` has copied the documents it reads into .deploy/.
FROM node:22.23-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
WORKDIR /srv/mcp
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY bin ./bin
COPY src ./src
# The documents land at /srv/docs and /srv/CONTRIBUTING.md, where src/knowledge.ts looks for them.
COPY .deploy/ /srv/
USER node
EXPOSE 8080
CMD ["node", "bin/chitanion-http.mjs"]
