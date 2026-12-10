FROM node:22-alpine

WORKDIR /app

# Copy only the zero-dependency backend
COPY server/package.json ./server/package.json
COPY server/*.ts ./server/

# Create runtime data directory owned by non-root user
RUN mkdir -p /app/server/data && chown -R node:node /app/server/data

USER node

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8080

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/api/health >/dev/null || exit 1

CMD ["node", "server/index.ts"]
