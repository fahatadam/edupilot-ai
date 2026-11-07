FROM node:24-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.32.1 --activate
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @edupilot/backend... build
RUN pnpm --filter @edupilot/backend deploy --prod --legacy /out

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=4000
COPY --from=builder --chown=node:node /out ./
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
