module OpenProject
  module MindMap
    class Engine < ::Rails::Engine
      engine_name :openproject_mind_map

      include OpenProject::Plugins::ActsAsOpEngine

      register "openproject-mind_map",
               author: "OpenProject Mind Map contributors",
               description: "Visual mind map for managing work package relations.",
               version: OpenProject::MindMap::VERSION,
               requires_openproject: ">= 17.0.1" do
        settings default: OpenProject::MindMap::Settings::DEFAULTS,
                 partial: "openproject_mind_map/mind_map_settings"

        project_module :mind_map do
          permission :view_mind_map, { mind_maps: :show }
        end

        menu :project_menu,
             :mind_map,
             { controller: "/mind_maps", action: "show" },
             param: :project_id,
             caption: :"openproject_mind_map.menu_title",
             after: :work_packages,
             icon: "icon2 icon-graph",
             if: ->(project) { project.module_enabled?(:mind_map) }
      end

      assets %w(
        openproject_mind_map/mind_map.js
        openproject_mind_map/mind_map.css
        openproject_mind_map/vendor/vis-network.min.js
        openproject_mind_map/vendor/vis-network.min.css
      )
    end
  end
end
