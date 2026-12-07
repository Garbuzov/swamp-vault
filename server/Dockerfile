FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --chown=node:node src ./src

ENV NODE_ENV=production
EXPOSE 4000

# Node 24 executes TypeScript directly via type stripping: no build step, no tsx.
# The service never writes to disk and PORT is above 1024, so an unprivileged
# user is enough. node:24-alpine already ships this account (uid 1000).
USER node
CMD ["node", "src/index.ts"]
