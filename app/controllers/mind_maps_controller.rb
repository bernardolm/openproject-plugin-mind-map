class MindMapsController < ApplicationController
  before_action :find_project_by_project_id
  before_action :authorize

  menu_item :mind_map

  def show
    @project_id = @project.id

    respond_to do |format|
      format.html
      format.json do
        work_packages = WorkPackage
          .visible(current_user)
          .where(project_id: @project.id)
          .select(:id, :subject)

        work_package_ids = work_packages.map(&:id)

        relations = if work_package_ids.any?
                      Relation
                        .where(from_id: work_package_ids, to_id: work_package_ids)
                        .select(:id, :from_id, :to_id, :relation_type)
                    else
                      Relation.none
                    end

        render json: {
          nodes: work_packages.map do |wp|
            {
              id: wp.id,
              label: "#{wp.id}: #{wp.subject}".strip,
              title: wp.subject.to_s
            }
          end,
          edges: relations.map do |rel|
            {
              id: rel.id,
              from: rel.from_id,
              to: rel.to_id,
              type: rel.relation_type,
              label: rel.relation_type
            }
          end
        }
      end
    end
  end
end
