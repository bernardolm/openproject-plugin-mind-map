(function () {
  "use strict";

  var page = document.querySelector('[data-mind-map="true"]');
  if (!page || !window.vis) {
    return;
  }

  var projectId = page.getAttribute("data-project-id");
  var apiBase = page.getAttribute("data-api-base") || "/api/v3";

  var statusEl = document.getElementById("mind-map-status");
  var container = document.getElementById("mind-map-container");
  var addEdgeBtn = document.getElementById("mm-add-edge");
  var updateBtn = document.getElementById("mm-update-type");
  var deleteBtn = document.getElementById("mm-delete-edge");
  var typeSelect = document.getElementById("mm-relation-type");
  var typeChips = document.getElementById("mm-type-chips");
  var deleteChip = document.getElementById("mm-delete-chip");

  var relationTypes = [
    { id: "relates", label: "relates" },
    { id: "duplicates", label: "duplicates" },
    { id: "duplicated", label: "duplicated" },
    { id: "blocks", label: "blocks" },
    { id: "blocked", label: "blocked" },
    { id: "precedes", label: "precedes" },
    { id: "follows", label: "follows" },
    { id: "includes", label: "includes" },
    { id: "partof", label: "part of" },
    { id: "requires", label: "requires" },
    { id: "required", label: "required" }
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

  function normalizeUrl(href) {
    if (!href) {
      return href;
    }
    if (href.indexOf("http") === 0) {
      return href;
    }
    return new URL(href, window.location.origin).toString();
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

  function fetchAllPages(url) {
    var items = [];
    var next = url;

    function fetchNext() {
      if (!next) {
        return Promise.resolve(items);
      }

      return apiFetch(next).then(function (data) {
        if (data && data._embedded && data._embedded.elements) {
          items = items.concat(data._embedded.elements);
        }
        if (data && data._links && data._links.nextByOffset && data._links.nextByOffset.href) {
          next = normalizeUrl(data._links.nextByOffset.href);
        } else {
          next = null;
        }
        return fetchNext();
      });
    }

    return fetchNext();
  }

  function chunk(array, size) {
    var chunks = [];
    for (var i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  function populateTypeControls() {
    relationTypes.forEach(function (type) {
      var option = document.createElement("option");
      option.value = type.id;
      option.textContent = type.label;
      typeSelect.appendChild(option);

      var chip = document.createElement("div");
      chip.className = "mind-map-chip";
      chip.textContent = type.label;
      chip.setAttribute("draggable", "true");
      chip.dataset.relationType = type.id;
      typeChips.appendChild(chip);
    });
  }

  function currentType() {
    return typeSelect.value || relationTypes[0].id;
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

  function relationEndpoints(relation) {
    if (!relation || !relation._links) {
      return { fromId: null, toId: null };
    }
    var fromId = idFromHref(relation._links.from && relation._links.from.href);
    var toId = idFromHref(relation._links.to && relation._links.to.href);
    return { fromId: fromId, toId: toId };
  }

  function fetchRelationDetails(relation) {
    if (relation && relation._links && relation._links.from && relation._links.to) {
      return Promise.resolve(relation);
    }
    if (relation && relation._links && relation._links.self && relation._links.self.href) {
      return apiFetch(normalizeUrl(relation._links.self.href));
    }
    return Promise.resolve(relation);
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

  function buildGraph(workPackages, relations) {
    var nodes = new vis.DataSet();
    var edges = new vis.DataSet();

    workPackages.forEach(function (wp) {
      nodes.add({
        id: wp.id,
        label: wp.id + ": " + (wp.subject || ""),
        title: wp.subject || ""
      });
    });

    relations.forEach(function (rel) {
      var relationId = relationIdFromResponse(rel);
      var endpoints = relationEndpoints(rel);
      if (!relationId || !endpoints.fromId || !endpoints.toId) {
        return;
      }
      if (!nodes.get(endpoints.fromId) || !nodes.get(endpoints.toId)) {
        return;
      }
      edges.add({
        id: relationId,
        from: endpoints.fromId,
        to: endpoints.toId,
        label: rel.type || "relates",
        relationType: rel.type || "relates",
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
      edges: {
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
                edges.update({ id: existingEdgeId, label: type, relationType: type });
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
                  label: type,
                  relationType: type,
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

  function loadMindMap() {
    setStatus("Loading mind map...", false);

    populateTypeControls();

    var workPackagesUrl = apiBase + "/projects/" + projectId + "/work_packages?pageSize=200";

    return fetchAllPages(workPackagesUrl)
      .then(function (workPackages) {
        var ids = workPackages.map(function (wp) {
          return String(wp.id);
        });

        if (ids.length === 0) {
          return { workPackages: workPackages, relations: [] };
        }

        var relationChunks = chunk(ids, 50);
        var relationPromises = relationChunks.map(function (group) {
          var filters = encodeURIComponent(
            JSON.stringify([{ involved: { operator: "=", values: group } }])
          );
          var relationsUrl = apiBase + "/relations?filters=" + filters + "&pageSize=200";
          return fetchAllPages(relationsUrl);
        });

        return Promise.all(relationPromises).then(function (chunks) {
          var flat = [].concat.apply([], chunks);
          return Promise.all(flat.map(fetchRelationDetails)).then(function (relations) {
            return { workPackages: workPackages, relations: relations };
          });
        });
      })
      .then(function (data) {
        var graph = buildGraph(data.workPackages, data.relations);
        var network = graph.network;
        var edges = graph.edges;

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
          updateRelation(edgeId, currentType())
            .then(function () {
              edges.update({ id: edgeId, label: currentType(), relationType: currentType() });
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
            updateRelation(edgeId, relationType)
              .then(function () {
                edges.update({ id: edgeId, label: relationType, relationType: relationType });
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
