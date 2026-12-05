FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:26-alpine
WORKDIR /app
# Даты занятий и счётчик ДЗ считаются по московскому времени
RUN apk add --no-cache tzdata
ENV NODE_ENV=production \
    NUXT_DATA_DIR=/data \
    PORT=3000 \
    TZ=Europe/Moscow
COPY --from=build /app/.output ./.output
COPY scripts/data-tools.mjs ./scripts/data-tools.mjs
COPY server/db/schema.ts ./server/db/schema.ts
VOLUME /data
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
