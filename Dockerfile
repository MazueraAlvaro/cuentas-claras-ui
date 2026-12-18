FROM node:25-alpine AS build

WORKDIR /cuentas-claras-ui

# The lockfile travels with package.json so a rebuild installs the versions
# that were tested, not whatever is newest. The API's Dockerfile had the same
# gap and a rebuild there produced a container that would not start.
COPY package.json package.json
COPY package-lock.json package-lock.json
RUN npm ci

COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine

RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/

COPY --from=build /cuentas-claras-ui/build/ /usr/share/nginx/html/

EXPOSE 8080