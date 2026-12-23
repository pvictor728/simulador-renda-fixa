FROM node:24-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencias
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

FROM dependencias AS testes
CMD ["npm", "test"]

FROM dependencias AS build
RUN npm run build

FROM node:24-slim AS telas
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci && npx playwright install --with-deps --only-shell chromium
COPY . .
COPY --from=build /app/.next/standalone ./servidor
COPY --from=build /app/.next/static ./servidor/.next/static
CMD ["npm", "run", "test:telas"]

FROM base
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static .next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
