OpenProject::MindMap::Engine.routes.draw do
  get "projects/:project_id/mind_map", to: "mind_maps#show", as: :mind_map
end
