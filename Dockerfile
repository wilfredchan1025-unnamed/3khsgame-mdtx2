FROM node:24-alpine

WORKDIR /app

COPY package.json index.html ./
COPY css ./css
COPY js ./js
COPY assets ./assets
COPY server ./server

RUN mkdir -p /data

ENV HOST=0.0.0.0 \
    PORT=3000 \
    DB_PATH=/data/sanguo.sqlite \
    TRUST_PROXY=true

VOLUME ["/data"]

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/index.js"]
