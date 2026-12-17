# Static server of a single-page app. The build context is the app's `dist` folder, built
# by the CI with the production WEB_ORIGIN_* variables.
FROM caddy:2-alpine

COPY spa.Caddyfile /etc/caddy/Caddyfile
COPY dist/ /srv/
