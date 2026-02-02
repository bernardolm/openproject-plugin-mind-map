# Docker setup (OpenProject 17.x)

This plugin must be baked into a custom OpenProject image. The official image does not load plugins dynamically.

The steps below follow the OpenProject Docker guidance: add a `Gemfile.plugins`, build a custom image, run `bundle install`, then precompile assets.

## Option A: Docker Compose (recommended)

1) Create a build directory (choose any name), and place the plugin repo inside it.

Example layout:
```
custom-openproject/
  Dockerfile
  Gemfile.plugins
  plugins/
    openproject-plugin-mind-map/
```

Copy this plugin repository into `plugins/openproject-plugin-mind-map`.

2) Create `Gemfile.plugins` in `custom-openproject/`:
```
# custom-openproject/Gemfile.plugins

group :opf_plugins do
  gem "openproject-mind_map", path: "/app/vendor/plugins/openproject-mind_map"
end
```

3) Create `Dockerfile` in `custom-openproject/` (use the same tag as your OpenProject version):
```
# custom-openproject/Dockerfile

FROM openproject/openproject:17.0.1

COPY Gemfile.plugins /app/
COPY plugins/openproject-plugin-mind-map /app/vendor/plugins/openproject-mind_map

RUN bundle config unset deployment && bundle install && bundle config set deployment 'true'
RUN ./docker/prod/setup/precompile-assets.sh
```

4) Update your `docker-compose.yml` OpenProject service to build this image.

Example snippet:
```
services:
  openproject:
    build: ./custom-openproject
    image: openproject-mind-map:17.0.1
```

5) Rebuild and restart:
```
docker compose up -d --build
```

6) Enable the module in a project:
- Project settings -> Modules -> Mind Map

7) Configure global settings:
- Administration -> Plugins -> OpenProject Mind Map

## Option B: All-in-one container (single docker run)

1) Build the custom image:
```
docker build -t openproject-mind-map:17.0.1 ./custom-openproject
```

2) Run the container using the same environment variables and volumes you use today, but with the new image:
```
docker run -d --name openproject \
  -e OPENPROJECT_SECRET_KEY_BASE=... \
  -e OPENPROJECT_HOST__NAME=... \
  -p 8080:80 \
  openproject-mind-map:17.0.1
```

## Notes
- When you update the plugin code, rebuild the custom image and restart the container.
- If you use a different OpenProject tag (e.g., `17`), use that same tag in the `FROM` line and image name.
- If your deployment uses a `-slim` image tag, use a multi-stage build to copy the bundled gems and precompiled assets from a non-slim build stage (see the OpenProject Docker docs).

Reference documentation (OpenProject Docker):
- https://www.openproject.org/docs/installation-and-operations/installation/docker/
