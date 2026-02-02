require_relative "lib/open_project/mind_map/version"

Gem::Specification.new do |s|
  s.name        = "openproject-mind_map"
  s.version     = OpenProject::MindMap::VERSION
  s.summary     = "Mind map for OpenProject work package relations"
  s.description = "Visualize and manage work package relations with a mind map interface."
  s.authors     = ["OpenProject Mind Map contributors"]
  s.email       = ["maintainers@example.com"]
  s.license     = "GPL-3.0"

  s.files = Dir[
    "{app,config,lib,LICENSES}/**/*",
    "README.md",
    "LICENSE.txt",
    "Gemfile"
  ]

  s.add_dependency "openproject", ">= 17.0.1"
end
