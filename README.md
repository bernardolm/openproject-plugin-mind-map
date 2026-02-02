# OpenProject Mind Map Plugin

Visualize and manage work package relations using a mind map inside OpenProject.

## Features
- Visual graph of work packages and their relations
- Drag from one task to another to create a relation
- Drag again with the same relation type to delete the relation
- Drag a relation type chip onto a selected relation to change its type
- Relation-type colors/icons and layout presets for a mind map feel

## Requirements
- OpenProject 17.0.1 or newer (self-hosted)

## Installation (development)
1. Add the plugin to your OpenProject `Gemfile.plugins`:

```ruby
# Gemfile.plugins

gem "openproject-mind_map", path: "../openproject-plugin-mind-map"
```

2. Install dependencies and restart OpenProject:

```sh
bundle install
```

3. Enable the module in each project:
- Project settings -> Modules -> Mind Map

## Notes
- The plugin loads graph data from a backend JSON endpoint at `/projects/:project_id/mind_map.json`.
- Relation mutations still use the OpenProject REST API from the browser. Users need permissions to view work packages and manage relations.

## Settings
Configure the plugin in **Administration -> Plugins -> OpenProject Mind Map**:
- Relation types (comma-separated list of relation keys)
- Default layout preset
- Page size (maximum number of nodes to load; 0 for no limit)

## References
- Notes from the OpenProject proto plugin: `docs/openproject-proto_plugin-notes.md`
- Docker setup guide: `docs/setup-docker.md`
- Relation type values come from OpenProject's relation API.

## License
GPL-3.0 for the plugin code. See `LICENSES/vis-network-LICENSE.txt` for the bundled vis-network dependency.
