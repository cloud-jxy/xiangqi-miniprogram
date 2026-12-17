FROM node:20-bookworm-slim

ENV npm_config_registry=https://registry.npmmirror.com

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY app.js app.json app.wxss sitemap.json ./
COPY pages/ ./pages/
COPY utils/ ./utils/
COPY cloudbase/ ./cloudbase/
COPY project.config.json ./

RUN npm ls --depth=0

CMD ["node", "-v"]
