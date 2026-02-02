module OpenProject
  module MindMap
    module Settings
      DEFAULT_RELATION_TYPES = %w[
        relates
        duplicates
        duplicated
        blocks
        blocked
        precedes
        follows
        includes
        partof
        requires
        required
      ].freeze

      DEFAULT_LAYOUT = "mind_map"
      DEFAULT_PAGE_SIZE = 200

      DEFAULTS = {
        "relation_types" => DEFAULT_RELATION_TYPES.join(", "),
        "default_layout" => DEFAULT_LAYOUT,
        "page_size" => DEFAULT_PAGE_SIZE
      }.freeze

      def self.plugin_settings
        Setting.plugin_openproject_mind_map || {}
      end

      def self.relation_types
        parse_list(plugin_settings["relation_types"], DEFAULT_RELATION_TYPES)
      end

      def self.default_layout
        value = plugin_settings["default_layout"].to_s.strip
        value.empty? ? DEFAULT_LAYOUT : value
      end

      def self.page_size
        raw = plugin_settings["page_size"]
        value = begin
          Integer(raw)
        rescue StandardError
          nil
        end
        value.nil? ? DEFAULT_PAGE_SIZE : value
      end

      def self.page_size_limit
        value = page_size
        value && value > 0 ? value : nil
      end

      def self.parse_list(raw, fallback)
        return fallback if raw.nil?

        items = raw
          .to_s
          .split(/[,\\n]/)
          .map { |item| item.strip }
          .reject(&:empty?)
          .uniq

        items.empty? ? fallback : items
      end
    end
  end
end
