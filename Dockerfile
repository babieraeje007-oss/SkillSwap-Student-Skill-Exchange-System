FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --chown=node:node public ./public
COPY --chown=node:node server ./server
COPY --chown=node:node scripts ./scripts
COPY --chown=node:node database/schema.sql ./database/schema.sql
USER node
EXPOSE 8888
CMD ["sh","-c","node scripts/docker-init.cjs && exec node scripts/local-server.cjs"]
