(function () {
  "use strict";

  var page = document.querySelector('[data-mind-map="true"]');
  if (!page || !window.vis) {
    return;
  }

  var apiBase = page.getAttribute("data-api-base") || "/api/v3";
  var dataUrl = page.getAttribute("data-json-url");
  var relationTypeConfig = page.getAttribute("data-relation-types");
  var defaultLayout = page.getAttribute("data-default-layout");
  var layoutLabelConfig = page.getAttribute("data-layout-labels");

  var statusEl = document.getElementById("mind-map-status");
  var container = document.getElementById("mind-map-container");
  var addEdgeBtn = document.getElementById("mm-add-edge");
  var updateBtn = document.getElementById("mm-update-type");
  var deleteBtn = document.getElementById("mm-delete-edge");
  var typeSelect = document.getElementById("mm-relation-type");
  var layoutSelect = document.getElementById("mm-layout");
  var typeChips = document.getElementById("mm-type-chips");
  var deleteChip = document.getElementById("mm-delete-chip");

  var relationTypeStyles = {
    relates: { label: "relates", color: "#5c7cfa", icon: "R" },
    duplicates: { label: "duplicates", color: "#9775fa", icon: "D" },
    duplicated: { label: "duplicated", color: "#b197fc", icon: "d" },
    blocks: { label: "blocks", color: "#fa5252", icon: "B" },
    blocked: { label: "blocked", color: "#ff8787", icon: "b" },
    precedes: { label: "precedes", color: "#12b886", icon: "P" },
    follows: { label: "follows", color: "#51cf66", icon: "F" },
    includes: { label: "includes", color: "#4dabf7", icon: "I" },
    partof: { label: "part of", color: "#74c0fc", icon: "O" },
    requires: { label: "requires", color: "#f59f00", icon: "RQ" },
    required: { label: "required", color: "#ffd43b", icon: "rq" }
  };

  var fallbackPalette = [
    "#5c7cfa",
    "#12b886",
    "#f59f00",
    "#fa5252",
    "#4dabf7",
    "#9775fa",
    "#51cf66",
    "#ff8787"
  ];

  function parseJsonAttribute(value) {
    if (!value) {
      return null;
    }
    try {
      return JSON.parse(value);
    } catch (e) {
      return null;
    }
  }

  function hashIndex(value, modulo) {
    var hash = 0;
    for (var i = 0; i < value.length; i += 1) {
      hash = (hash + value.charCodeAt(i) * (i + 1)) % modulo;
    }
    return hash;
  }

  function fallbackStyle(type) {
    var color = fallbackPalette[hashIndex(type, fallbackPalette.length)];
    return {
      label: type,
      color: color,
      icon: type.slice(0, 2).toUpperCase()
    };
  }

  function styleForType(type) {
    return relationTypeStyles[type] || fallbackStyle(type);
  }

  var configuredTypes = parseJsonAttribute(relationTypeConfig);
  if (!Array.isArray(configuredTypes) || !configuredTypes.length) {
    configuredTypes = Object.keys(relationTypeStyles);
  }

  var relationTypes = configuredTypes.map(function (id) {
    var entry = styleForType(id);
    return { id: id, label: entry.label };
  });

  var layoutPresets = [
    {
      id: "mind_map",
      label: "Mind map",
      options: {
        layout: { improvedLayout: true },
        physics: {
          enabled: true,
          barnesHut: {
            gravitationalConstant: -3200,
            centralGravity: 0.2,
            springLength: 140,
            springConstant: 0.04
          }
        },
        edges: { smooth: { type: "dynamic" } }
      }
    },
    {
      id: "radial",
      label: "Radial",
      options: {
        layout: { improvedLayout: true },
        physics: {
          enabled: true,
          solver: "forceAtlas2Based",
          forceAtlas2Based: {
            gravitationalConstant: -50,
            centralGravity: 0.01,
            springLength: 180,
            springConstant: 0.08
          }
        },
        edges: { smooth: { type: "dynamic" } }
      }
    },
    {
      id: "hier_lr",
      label: "Hierarchical (L-R)",
      options: {
        layout: {
          hierarchical: {
            enabled: true,
            direction: "LR",
            levelSeparation: 200,
            nodeSpacing: 160,
            sortMethod: "directed"
          }
        },
        physics: { enabled: false },
        edges: { smooth: { type: "cubicBezier", roundness: 0.2 } }
      }
    },
    {
      id: "hier_ud",
      label: "Hierarchical (T-B)",
      options: {
        layout: {
          hierarchical: {
            enabled: true,
            direction: "UD",
            levelSeparation: 180,
            nodeSpacing: 150,
            sortMethod: "directed"
          }
        },
        physics: { enabled: false },
        edges: { smooth: { type: "cubicBezier", roundness: 0.2 } }
      }
    },
    {
      id: "free",
      label: "Free",
      options: {
        layout: { hierarchical: false },
        physics: {
          enabled: true,
          barnesHut: {
            gravitationalConstant: -2200,
            springLength: 160,
            springConstant: 0.03
          }
        },
        edges: { smooth: { type: "dynamic" } }
      }
    }
  ];

  function setStatus(message, isError) {
    if (!statusEl) {
      return;
    }
    statusEl.textContent = message || "";
    statusEl.classList.toggle("is-error", !!isError);
  }

  function csrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute("content") : null;
  }

  function idFromHref(href) {
    if (!href) {
      return null;
    }
    var parts = href.split("/");
    var last = parts[parts.length - 1];
    var id = parseInt(last, 10);
    return Number.isNaN(id) ? null : id;
  }

  function apiFetch(url, options) {
    var headers = {
      Accept: "application/hal+json"
    };

    if (options && options.body) {
      headers["Content-Type"] = "application/json";
    }

    var token = csrfToken();
    if (token) {
      headers["X-CSRF-Token"] = token;
    }

    var fetchOptions = Object.assign(
      {
        credentials: "same-origin",
        headers: headers
      },
      options || {}
    );

    return fetch(url, fetchOptions).then(function (response) {
      if (response.status === 204) {
        return null;
      }
      return response
        .text()
        .then(function (text) {
          if (!text) {
            return null;
          }
          try {
            return JSON.parse(text);
          } catch (e) {
            return text;
          }
        })
        .then(function (payload) {
          if (!response.ok) {
            var message = "Request failed";
            if (payload && payload.message) {
              message = payload.message;
            }
            var error = new Error(message);
            error.payload = payload;
            throw error;
          }
          return payload;
        });
    });
  }

  function populateTypeControls() {
    relationTypes.forEach(function (type) {
      var style = relationTypeStyles[type.id] || {};
      var option = document.createElement("option");
      option.value = type.id;
      option.textContent = type.label;
      typeSelect.appendChild(option);

      var chip = document.createElement("div");
      chip.className = "mind-map-chip";
      var icon = document.createElement("span");
      icon.className = "mind-map-chip-icon";
      icon.textContent = style.icon || type.label.slice(0, 1).toUpperCase();
      icon.style.backgroundColor = style.color || "#5c7cfa";

      var label = document.createElement("span");
      label.textContent = type.label;

      chip.appendChild(icon);
      chip.appendChild(label);
      chip.setAttribute("draggable", "true");
      chip.dataset.relationType = type.id;
      typeChips.appendChild(chip);
    });
  }

  function applyLayoutLabels() {
    var labels = parseJsonAttribute(layoutLabelConfig) || {};
    layoutPresets = layoutPresets.map(function (preset) {
      if (labels[preset.id]) {
        return Object.assign({}, preset, { label: labels[preset.id] });
      }
      return preset;
    });
  }

  function populateLayoutControls() {
    layoutPresets.forEach(function (preset) {
      var option = document.createElement("option");
      option.value = preset.id;
      option.textContent = preset.label;
      layoutSelect.appendChild(option);
    });
  }

  function currentType() {
    return typeSelect.value || relationTypes[0].id;
  }
  function currentTypeStyle() {
    return styleForType(currentType());
  }

  function edgeBetween(fromId, toId, edgesDataset) {
    var ids = edgesDataset.getIds({
      filter: function (item) {
        return (
          (item.from === fromId && item.to === toId) ||
          (item.from === toId && item.to === fromId)
        );
      }
    });
    return ids.length > 0 ? ids[0] : null;
  }

  function relationIdFromResponse(relation) {
    if (!relation) {
      return null;
    }
    if (relation.id) {
      return relation.id;
    }
    if (relation._links && relation._links.self && relation._links.self.href) {
      return idFromHref(relation._links.self.href);
    }
    return null;
  }

  function createRelation(fromId, toId, type) {
    var payload = {
      type: type,
      _links: {
        to: { href: apiBase + "/work_packages/" + toId }
      }
    };

    return apiFetch(apiBase + "/work_packages/" + fromId + "/relations", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  }

  function updateRelation(relationId, type) {
    return apiFetch(apiBase + "/relations/" + relationId, {
      method: "PATCH",
      body: JSON.stringify({ type: type })
    });
  }

  function deleteRelation(relationId) {
    return apiFetch(apiBase + "/relations/" + relationId, {
      method: "DELETE"
    });
  }

  function buildGraph(nodeData, edgeData) {
    var nodes = new vis.DataSet();
    var edges = new vis.DataSet();

    nodeData.forEach(function (node) {
      nodes.add({
        id: node.id,
        label: node.label || String(node.id),
        title: node.title || ""
      });
    });

    edgeData.forEach(function (edge) {
      if (!edge || !edge.id || !edge.from || !edge.to) {
        return;
      }
      if (!nodes.get(edge.from) || !nodes.get(edge.to)) {
        return;
      }
      var style = styleForType(edge.type || "relates");
      edges.add({
        id: edge.id,
        from: edge.from,
        to: edge.to,
        label: style.label,
        relationType: edge.type || "relates",
        color: { color: style.color },
        font: { color: style.color },
        arrows: "to"
      });
    });

    var options = {
      layout: {
        improvedLayout: true
      },
      physics: {
        stabilization: false,
        barnesHut: { gravitationalConstant: -3000 }
      },
      interaction: {
        hover: true
      },
      nodes: {
        shape: "box",
        margin: { top: 8, right: 10, bottom: 8, left: 10 },
        color: {
          background: "#ffffff",
          border: "#adb5bd",
          highlight: {
            background: "#f1f3f5",
            border: "#495057"
          }
        },
        shadow: {
          enabled: true,
          color: "rgba(0,0,0,0.08)",
          size: 8,
          x: 0,
          y: 2
        }
      },
      edges: {
        width: 2,
        smooth: true,
        font: { align: "horizontal" }
      },
      manipulation: {
        enabled: false,
        addEdge: function (data, callback) {
          if (data.from === data.to) {
            callback(null);
            return;
          }

          var type = currentType();
          var style = styleForType(type);
          var existingEdgeId = edgeBetween(data.from, data.to, edges);

          if (existingEdgeId) {
            var existingEdge = edges.get(existingEdgeId);
            if (existingEdge && existingEdge.relationType === type) {
              deleteRelation(existingEdgeId)
                .then(function () {
                  edges.remove(existingEdgeId);
                  setStatus("Relation deleted.", false);
                })
                .catch(function (error) {
                  setStatus(error.message || "Failed to delete relation.", true);
                })
                .finally(function () {
                  callback(null);
                });
              return;
            }

            updateRelation(existingEdgeId, type)
              .then(function () {
                edges.update({
                  id: existingEdgeId,
                  label: style.label,
                  relationType: type,
                  color: { color: style.color },
                  font: { color: style.color }
                });
                setStatus("Relation updated.", false);
              })
              .catch(function (error) {
                setStatus(error.message || "Failed to update relation.", true);
              })
              .finally(function () {
                callback(null);
              });
            return;
          }

          createRelation(data.from, data.to, type)
            .then(function (relation) {
              var relationId = relationIdFromResponse(relation);
              if (relationId) {
                edges.add({
                  id: relationId,
                  from: data.from,
                  to: data.to,
                  label: style.label,
                  relationType: type,
                  color: { color: style.color },
                  font: { color: style.color },
                  arrows: "to"
                });
                setStatus("Relation created.", false);
              }
            })
            .catch(function (error) {
              setStatus(error.message || "Failed to create relation.", true);
            })
            .finally(function () {
              callback(null);
            });
        }
      }
    };

    var network = new vis.Network(container, { nodes: nodes, edges: edges }, options);
    return { network: network, nodes: nodes, edges: edges };
  }

  function applyLayoutPreset(network, presetId) {
    var preset = layoutPresets.find(function (item) {
      return item.id === presetId;
    });
    if (!preset) {
      return;
    }
    network.setOptions(preset.options);
    network.stabilize(150);
  }

  function loadMindMap() {
    setStatus("Loading mind map...", false);

    populateTypeControls();
    applyLayoutLabels();
    populateLayoutControls();
    if (layoutPresets.length) {
      layoutSelect.value = defaultLayout || layoutPresets[0].id;
      if (!layoutSelect.value) {
        layoutSelect.value = layoutPresets[0].id;
      }
    }

    if (!dataUrl) {
      setStatus("Missing mind map data endpoint.", true);
      return Promise.resolve();
    }

    return apiFetch(dataUrl)
      .then(function (data) {
        var graph = buildGraph(data.nodes || [], data.edges || []);
        var network = graph.network;
        var edges = graph.edges;

        applyLayoutPreset(network, layoutSelect.value);

        addEdgeBtn.addEventListener("click", function () {
          network.addEdgeMode();
          setStatus("Drag between tasks to create or update a relation.", false);
        });

        updateBtn.addEventListener("click", function () {
          var selection = network.getSelectedEdges();
          if (!selection.length) {
            setStatus("Select a relation first.", true);
            return;
          }
          var edgeId = selection[0];
          var style = currentTypeStyle();
          updateRelation(edgeId, currentType())
            .then(function () {
              edges.update({
                id: edgeId,
                label: style.label,
                relationType: currentType(),
                color: { color: style.color },
                font: { color: style.color }
              });
              setStatus("Relation updated.", false);
            })
            .catch(function (error) {
              setStatus(error.message || "Failed to update relation.", true);
            });
        });

        deleteBtn.addEventListener("click", function () {
          var selection = network.getSelectedEdges();
          if (!selection.length) {
            setStatus("Select a relation first.", true);
            return;
          }
          var edgeId = selection[0];
          deleteRelation(edgeId)
            .then(function () {
              edges.remove(edgeId);
              setStatus("Relation deleted.", false);
            })
            .catch(function (error) {
              setStatus(error.message || "Failed to delete relation.", true);
            });
        });

        network.on("selectEdge", function (params) {
          if (params.edges.length) {
            var edge = edges.get(params.edges[0]);
            if (edge && edge.relationType) {
              typeSelect.value = edge.relationType;
            }
          }
        });

        layoutSelect.addEventListener("change", function () {
          applyLayoutPreset(network, layoutSelect.value);
        });

        page.addEventListener("dragover", function (event) {
          if (event.dataTransfer) {
            event.preventDefault();
          }
        });

        page.addEventListener("drop", function (event) {
          if (!event.dataTransfer) {
            return;
          }
          event.preventDefault();

          var relationType = event.dataTransfer.getData("relation-type");
          var relationDelete = event.dataTransfer.getData("relation-delete");
          var selection = network.getSelectedEdges();

          if (!selection.length) {
            setStatus("Select a relation first.", true);
            return;
          }

          var edgeId = selection[0];
          if (relationDelete) {
            deleteRelation(edgeId)
              .then(function () {
                edges.remove(edgeId);
                setStatus("Relation deleted.", false);
              })
              .catch(function (error) {
                setStatus(error.message || "Failed to delete relation.", true);
              });
            return;
          }

          if (relationType) {
            var style = styleForType(relationType);
            updateRelation(edgeId, relationType)
              .then(function () {
                edges.update({
                  id: edgeId,
                  label: style.label,
                  relationType: relationType,
                  color: { color: style.color },
                  font: { color: style.color }
                });
                setStatus("Relation updated.", false);
              })
              .catch(function (error) {
                setStatus(error.message || "Failed to update relation.", true);
              });
          }
        });

        typeChips.addEventListener("dragstart", function (event) {
          if (!event.target || !event.dataTransfer) {
            return;
          }
          var chip = event.target;
          if (chip.dataset && chip.dataset.relationType) {
            event.dataTransfer.setData("relation-type", chip.dataset.relationType);
          }
        });

        deleteChip.addEventListener("dragstart", function (event) {
          if (event.dataTransfer) {
            event.dataTransfer.setData("relation-delete", "1");
          }
        });

        setStatus("Ready.", false);
      })
      .catch(function (error) {
        setStatus(error.message || "Unable to load mind map data.", true);
      });
  }

  loadMindMap();
})();
