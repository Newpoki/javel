# Image of a Node.js project (the API, the portfolio server, the database migrations). The build
# context holds `bundle.tar`: the project with its built files and its production node_modules,
# made by the CI with `pnpm deploy`. The command is set by compose.yaml.
FROM node:24-slim

# Prisma's migration engine links against OpenSSL: without it, Prisma cannot detect its version
# and looks for an engine other than the one the CI installed.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
WORKDIR /app
# ADD extracts the archive, keeping the symbolic links of the pnpm node_modules.
ADD bundle.tar /app/

# The volume of the API's uploads takes the owner of this folder: without it, `node` could not
# write there.
RUN mkdir -p /data/uploads && chown node:node /data/uploads

USER node
