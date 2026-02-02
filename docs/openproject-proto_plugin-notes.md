# OpenProject proto plugin notes

Reference repository:
- https://github.com/opf/openproject-proto_plugin

Key takeaways from the proto plugin README:
- Demonstrates multiple extension points in OpenProject (menus, hooks, notifications, homescreen blocks, seeders).
- Includes both Ruby on Rails and Angular frontend integration patterns.
- Shows how to add the plugin to `Gemfile.plugins`, run `./bin/setup_dev`, and verify in `/admin/plugins`.
- Notes that OpenProject no longer transforms JS/CSS via the Rails asset pipeline; use the Angular frontend module for builds.
- Documents the frontend linking flow that symlinks the plugin frontend into the core for Angular development.
- Provides examples for generators (`bin/rails` with `OPENPROJECT_ROOT`), I18n, models, seeders, and static assets registration.

How this plugin uses the reference:
- Use it as a baseline for menu placement, hook usage, and frontend bundling patterns when we add more advanced UI or Angular modules.
