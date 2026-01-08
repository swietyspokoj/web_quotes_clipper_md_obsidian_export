var defaults = {
  clips: [],
  noteTitle: "",
  sourceUrl: "",
  createdAt: ""
};

var OBSIDIAN_VAULT = "main";
var OBSIDIAN_PATH = "/";
var DEFAULT_TAG = "ai_shots";

var state = Object.assign({}, defaults);

var titleInput = document.getElementById("note-title");
var sourceUrlEl = document.getElementById("source-url");
var clipsList = document.getElementById("clips-list");
var clipCount = document.getElementById("clip-count");
var emptyState = document.getElementById("empty-state");
var previewEl = document.getElementById("markdown-preview");
var saveBtn = document.getElementById("save-btn");
var obsidianBtn = document.getElementById("obsidian-btn");
var resetBtn = document.getElementById("reset-btn");
var copyBtn = document.getElementById("copy-md-btn");

function refreshState() {
  chrome.storage.local.get(defaults, function (data) {
    state = Object.assign({}, defaults, data);
    render();
  });
}

function escapeYaml(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, " ");
}

function formatTimestamp(iso, forMarkdown) {
  if (!iso) {
    return "";
  }
  var date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return forMarkdown ? date.toISOString() : date.toLocaleString();
}

function normalizeTag(tag) {
  return String(tag || "")
    .trim()
    .replace(/^#/, "")
    .replace(/\s+/g, "_");
}

function parseTags(value) {
  return String(value || "")
    .split(/[,\n]+/)
    .map(function (item) {
      return normalizeTag(item);
    })
    .filter(function (tag) {
      return Boolean(tag);
    });
}

function formatTags(tags) {
  if (!tags || !tags.length) {
    return "";
  }
  return tags
    .map(function (tag) {
      return "#" + tag;
    })
    .join(" ");
}

function getAllTags() {
  var result = [];
  function addTag(tag) {
    if (!tag || result.indexOf(tag) !== -1) {
      return;
    }
    result.push(tag);
  }

  addTag(DEFAULT_TAG);
  state.clips.forEach(function (clip) {
    (clip.tags || []).forEach(function (tag) {
      addTag(normalizeTag(tag));
    });
  });

  return result;
}

function getClipTimestamp(clip) {
  var parsed = Date.parse((clip && clip.createdAt) || "");
  return Number.isNaN(parsed) ? 0 : parsed;
}

function getSortedClips() {
  return state.clips.slice().sort(function (a, b) {
    return getClipTimestamp(b) - getClipTimestamp(a);
  });
}

function formatListItem(text, tagLine) {
  var lines = String(text || "").split(/\r?\n/);
  var output = [];
  lines.forEach(function (line) {
    var trimmed = line.trim();
    if (!trimmed) {
      return;
    }
    output.push("- " + trimmed);
  });
  if (!output.length) {
    output.push("- " + String(text || "").trim());
  }
  if (tagLine) {
    output.push("  Tags: " + tagLine);
  }
  return output.join("\n");
}

function computeSourceLabel() {
  if (state.sourceUrl) {
    return state.sourceUrl;
  }
  if (!state.clips.length) {
    return "-";
  }
  var unique = {};
  state.clips.forEach(function (clip) {
    if (clip.url) {
      unique[clip.url] = true;
    }
  });
  var keys = Object.keys(unique);
  if (keys.length === 1) {
    return keys[0];
  }
  return "Multiple sources";
}

function buildMarkdown() {
  var title = (state.noteTitle || "Untitled").trim() || "Untitled";
  var date = state.createdAt || new Date().toISOString();
  var sourceUrl =
    state.sourceUrl || (state.clips[0] && state.clips[0].url) || "";

  var lines = [
    "---",
    'title: "' + escapeYaml(title) + '"',
    'date: "' + escapeYaml(date) + '"'
  ];

  var allTags = getAllTags();
  if (allTags.length) {
    lines.push(
      'tags: ["' +
        allTags
          .map(function (tag) {
            return escapeYaml(tag);
          })
          .join('", "') +
        '"]'
    );
  }

  if (sourceUrl) {
    lines.push('source: "' + escapeYaml(sourceUrl) + '"');
  }

  lines.push("---", "");

  var sortedClips = getSortedClips();
  if (!sortedClips.length) {
    return lines.join("\n");
  }

  var annotations = [];
  sortedClips.forEach(function (clip, index) {
    var tagLine = formatTags(clip.tags || []);
    lines.push(formatListItem(clip.text, tagLine));
    var annotationUrl = clip.selectionUrl || clip.url;
    if (annotationUrl) {
      annotations.push("[Annotation " + (index + 1) + "](" + annotationUrl + ")");
    }
    if (index !== sortedClips.length - 1) {
      lines.push("");
    }
  });

  if (annotations.length) {
    lines.push("", "## Annotations");
    annotations.forEach(function (annotation) {
      lines.push("- " + annotation);
    });
  }

  return lines.join("\n");
}

function sanitizeFilename(name) {
  var safe = String(name || "")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ");
  return safe || "Obsidian Clippings";
}

function ensureMarkdownExtension(name) {
  if (/\.md$/i.test(name)) {
    return name;
  }
  return name + ".md";
}

function buildObsidianFilePath() {
  var baseName = sanitizeFilename(state.noteTitle || "Obsidian Clippings");
  baseName = ensureMarkdownExtension(baseName);
  var path = String(OBSIDIAN_PATH || "").trim();
  if (!path || path === "/") {
    return baseName;
  }
  path = path.replace(/^\/+|\/+$/g, "");
  if (!path) {
    return baseName;
  }
  return path + "/" + baseName;
}

function buildObsidianUrl() {
  var markdown = buildMarkdown();
  var filePath = buildObsidianFilePath();
  return (
    "obsidian://new?vault=" +
    encodeURIComponent(OBSIDIAN_VAULT) +
    "&file=" +
    encodeURIComponent(filePath) +
    "&content=" +
    encodeURIComponent(markdown)
  );
}

function broadcastToTabs(message) {
  chrome.tabs.query({}, function (tabs) {
    tabs.forEach(function (tab) {
      if (tab.id === undefined) {
        return;
      }
      chrome.tabs.sendMessage(tab.id, message, function () {
        void chrome.runtime.lastError;
      });
    });
  });
}

function scrollToClip(clipId) {
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    var tab = tabs[0];
    if (!tab || tab.id === undefined) {
      return;
    }
    chrome.tabs.sendMessage(tab.id, { type: "scrollToClip", clipId: clipId }, function () {
      void chrome.runtime.lastError;
    });
  });
}

function removeClip(clipId) {
  var updated = state.clips.filter(function (clip) {
    return clip.id !== clipId;
  });
  chrome.storage.local.set({ clips: updated });
  broadcastToTabs({ type: "removeHighlight", clipId: clipId });
}

function setLocalClipTags(clipId, value) {
  var tags = parseTags(value);
  state.clips = state.clips.map(function (clip) {
    if (clip.id !== clipId) {
      return clip;
    }
    return Object.assign({}, clip, { tags: tags });
  });
  previewEl.textContent = buildMarkdown();
}

function updateClipTags(clipId, value) {
  var tags = parseTags(value);
  var updated = state.clips.map(function (clip) {
    if (clip.id !== clipId) {
      return clip;
    }
    return Object.assign({}, clip, { tags: tags });
  });
  chrome.storage.local.set({ clips: updated });
}

function renderClips() {
  clipsList.innerHTML = "";
  if (!state.clips.length) {
    emptyState.style.display = "block";
    return;
  }
  emptyState.style.display = "none";

  getSortedClips().forEach(function (clip) {
    var item = document.createElement("div");
    item.className = "clip-item";

    var meta = document.createElement("div");
    meta.className = "clip-meta";

    var urlLine = document.createElement("div");
    urlLine.textContent = clip.url || "";
    if (clip.selectionUrl) {
      urlLine.title = clip.selectionUrl;
    }
    meta.appendChild(urlLine);

    var text = document.createElement("div");
    text.className = "clip-text";
    text.textContent = clip.text || "";

    var tagsRow = document.createElement("div");
    tagsRow.className = "clip-tags";

    var tagsInput = document.createElement("input");
    tagsInput.type = "text";
    tagsInput.className = "tag-input";
    tagsInput.placeholder = "Tags (comma separated)";
    tagsInput.value = (clip.tags || []).join(", ");
    tagsInput.addEventListener("input", function () {
      setLocalClipTags(clip.id, tagsInput.value);
    });
    tagsInput.addEventListener("blur", function () {
      updateClipTags(clip.id, tagsInput.value);
    });

    tagsRow.appendChild(tagsInput);

    var actions = document.createElement("div");
    actions.className = "clip-actions";

    var viewBtn = document.createElement("button");
    viewBtn.className = "btn small ghost";
    viewBtn.textContent = "View in Text";
    viewBtn.addEventListener("click", function () {
      scrollToClip(clip.id);
    });

    var removeBtn = document.createElement("button");
    removeBtn.className = "btn small danger";
    removeBtn.textContent = "Remove";
    removeBtn.addEventListener("click", function () {
      removeClip(clip.id);
    });

    actions.appendChild(viewBtn);
    actions.appendChild(removeBtn);

    item.appendChild(meta);
    item.appendChild(text);
    item.appendChild(tagsRow);
    item.appendChild(actions);

    clipsList.appendChild(item);
  });
}

function render() {
  if (document.activeElement !== titleInput) {
    titleInput.value = state.noteTitle || "";
  }
  clipCount.textContent = String(state.clips.length);
  sourceUrlEl.textContent = computeSourceLabel();
  renderClips();
  previewEl.textContent = buildMarkdown();
}

var titleTimer = null;
titleInput.addEventListener("input", function () {
  if (titleTimer) {
    clearTimeout(titleTimer);
  }
  titleTimer = setTimeout(function () {
    chrome.storage.local.set({ noteTitle: titleInput.value });
  }, 250);
});

saveBtn.addEventListener("click", function () {
  var markdown = buildMarkdown();
  var blob = new Blob([markdown], { type: "text/markdown" });
  var url = URL.createObjectURL(blob);
  var filename = sanitizeFilename(state.noteTitle || "Obsidian Clippings") + ".md";
  chrome.downloads.download(
    {
      url: url,
      filename: filename,
      saveAs: true
    },
    function () {
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
    }
  );
});

if (obsidianBtn) {
  obsidianBtn.addEventListener("click", function () {
    var url = buildObsidianUrl();
    chrome.tabs.create({ url: url }, function () {
      void chrome.runtime.lastError;
    });
  });
}

function setCopyState() {
  if (!copyBtn) {
    return;
  }
  copyBtn.classList.add("copied");
  if (copyBtn.__copyTimer) {
    clearTimeout(copyBtn.__copyTimer);
  }
  copyBtn.__copyTimer = setTimeout(function () {
    copyBtn.classList.remove("copied");
  }, 1200);
}

function fallbackCopy(text) {
  var textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "absolute";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand("copy");
  } catch (error) {
    void error;
  }
  document.body.removeChild(textarea);
  setCopyState();
}

if (copyBtn) {
  copyBtn.addEventListener("click", function () {
    var markdown = buildMarkdown();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(markdown)
        .then(setCopyState)
        .catch(function () {
          fallbackCopy(markdown);
        });
    } else {
      fallbackCopy(markdown);
    }
  });
}

resetBtn.addEventListener("click", function () {
  var confirmed = confirm(
    "Reset the workspace? This clears all clips and removes highlights."
  );
  if (!confirmed) {
    return;
  }
  chrome.storage.local.set(Object.assign({}, defaults));
  broadcastToTabs({ type: "clearHighlights" });
});

chrome.storage.onChanged.addListener(function (changes, area) {
  if (area !== "local") {
    return;
  }
  if (
    changes.clips ||
    changes.noteTitle ||
    changes.sourceUrl ||
    changes.createdAt
  ) {
    refreshState();
  }
});

refreshState();
