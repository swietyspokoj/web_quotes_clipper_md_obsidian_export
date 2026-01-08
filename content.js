(function () {
  if (window.__obsidianClipperInitialized) {
    return;
  }
  window.__obsidianClipperInitialized = true;

  var BUTTON_ID = "obsidian-clipper-add-btn";
  var HIGHLIGHT_CLASS = "obsidian-clipper-highlight";
  var ACTIVE_CLASS = "obsidian-clipper-active";

  var style = document.createElement("style");
  style.textContent =
    "." +
    HIGHLIGHT_CLASS +
    "{" +
    "background: rgba(139, 92, 246, 0.35);" +
    "border-radius: 4px;" +
    "padding: 0.08em 0.2em;" +
    "box-shadow: 0 0 0 1px rgba(139, 92, 246, 0.35);" +
    "}" +
    "." +
    ACTIVE_CLASS +
    "{" +
    "animation: obsidianClipperPulse 1.2s ease;" +
    "}" +
    "@keyframes obsidianClipperPulse{" +
    "0%{box-shadow: 0 0 0 0 rgba(139,92,246,0.8);}" +
    "50%{box-shadow: 0 0 0 6px rgba(139,92,246,0.2);}" +
    "100%{box-shadow: 0 0 0 0 rgba(139,92,246,0.0);}" +
    "}" +
    "#" +
    BUTTON_ID +
    "{" +
    "position: fixed;" +
    "z-index: 2147483647;" +
    "padding: 8px 12px;" +
    "font: 600 12px/1 'Fira Sans', 'Segoe UI', sans-serif;" +
    "background: #1f1b2e;" +
    "color: #f5f3ff;" +
    "border: 1px solid rgba(139, 92, 246, 0.6);" +
    "border-radius: 999px;" +
    "box-shadow: 0 8px 24px rgba(0,0,0,0.35);" +
    "cursor: pointer;" +
    "opacity: 0;" +
    "pointer-events: none;" +
    "transform: translateY(-6px);" +
    "transition: opacity 0.15s ease, transform 0.15s ease;" +
    "}" +
    "#" +
    BUTTON_ID +
    ".visible{" +
    "opacity: 1;" +
    "pointer-events: auto;" +
    "transform: translateY(0);" +
    "}";
  document.documentElement.appendChild(style);

  var button = document.createElement("button");
  button.id = BUTTON_ID;
  button.type = "button";
  button.textContent = "Add to Note";
  document.body.appendChild(button);

  var activeRange = null;
  var activeText = "";

  function isEditableTarget(node) {
    if (!node) {
      return false;
    }
    var element =
      node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    if (!element) {
      return false;
    }
    return Boolean(
      element.closest("input, textarea, [contenteditable='true']")
    );
  }

  function isWithinHighlight(node) {
    if (!node) {
      return false;
    }
    var element =
      node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    if (!element) {
      return false;
    }
    return Boolean(element.closest("[data-obsidian-clipper]"));
  }

  function getSelectionRange() {
    var selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return null;
    }
    var range = selection.getRangeAt(0);
    if (range.collapsed) {
      return null;
    }
    if (isEditableTarget(range.commonAncestorContainer)) {
      return null;
    }
    if (isWithinHighlight(range.commonAncestorContainer)) {
      return null;
    }
    return range;
  }

  function showButton(rect) {
    if (!rect) {
      return;
    }
    var viewportWidth = document.documentElement.clientWidth;
    var left = Math.min(rect.right + 12, viewportWidth - 140);
    left = Math.max(left, 12);
    var top = Math.max(rect.top - 10, 12);
    button.style.left = left + "px";
    button.style.top = top + "px";
    button.classList.add("visible");
  }

  function hideButton() {
    button.classList.remove("visible");
  }

  function handleSelection() {
    var range = getSelectionRange();
    if (!range) {
      activeRange = null;
      activeText = "";
      hideButton();
      return;
    }
    var text = String(window.getSelection().toString() || "").trim();
    if (!text) {
      activeRange = null;
      activeText = "";
      hideButton();
      return;
    }
    activeRange = range.cloneRange();
    activeText = text;
    showButton(range.getBoundingClientRect());
  }

  function scheduleSelectionCheck() {
    setTimeout(handleSelection, 0);
  }

  function createClipId() {
    return (
      "obsidian-clip-" +
      Date.now() +
      "-" +
      Math.random().toString(36).slice(2, 8)
    );
  }

  function buildSelectionUrl(text) {
    var trimmed = String(text || "").trim();
    if (!trimmed) {
      return window.location.href;
    }
    var baseUrl = window.location.href;
    var hashIndex = baseUrl.indexOf("#");
    if (hashIndex >= 0) {
      baseUrl = baseUrl.slice(0, hashIndex);
    }
    return baseUrl + "#:~:text=" + encodeURIComponent(trimmed);
  }

  function rangeIntersectsNode(range, node) {
    try {
      return range.intersectsNode(node);
    } catch (error) {
      return false;
    }
  }

  function getTextNodesInRange(range) {
    var nodes = [];
    var root = range.commonAncestorContainer;
    if (!root) {
      return nodes;
    }
    if (root.nodeType === Node.TEXT_NODE) {
      if (rangeIntersectsNode(range, root) && String(root.nodeValue).trim()) {
        nodes.push(root);
      }
      return nodes;
    }
    var walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: function (node) {
          if (!node.nodeValue || !String(node.nodeValue).trim()) {
            return NodeFilter.FILTER_REJECT;
          }
          if (!rangeIntersectsNode(range, node)) {
            return NodeFilter.FILTER_REJECT;
          }
          if (isWithinHighlight(node)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );
    var current = walker.nextNode();
    while (current) {
      nodes.push(current);
      current = walker.nextNode();
    }
    return nodes;
  }

  function wrapTextNode(node, range, clipId, isFirst) {
    var nodeRange = document.createRange();
    nodeRange.selectNodeContents(node);
    var startOffset = node === range.startContainer ? range.startOffset : 0;
    var endOffset =
      node === range.endContainer ? range.endOffset : node.nodeValue.length;
    if (startOffset >= endOffset) {
      return false;
    }
    nodeRange.setStart(node, startOffset);
    nodeRange.setEnd(node, endOffset);

    var wrapper = document.createElement("span");
    wrapper.className = HIGHLIGHT_CLASS;
    wrapper.setAttribute("data-obsidian-clipper", clipId);
    if (isFirst) {
      wrapper.id = clipId;
    }

    try {
      nodeRange.surroundContents(wrapper);
      return true;
    } catch (error) {
      try {
        var contents = nodeRange.extractContents();
        wrapper.appendChild(contents);
        nodeRange.insertNode(wrapper);
        return true;
      } catch (innerError) {
        return false;
      }
    }
  }

  function highlightRange(range, clipId) {
    var textNodes = getTextNodesInRange(range);
    if (!textNodes.length) {
      return false;
    }
    textNodes.forEach(function (node, index) {
      wrapTextNode(node, range, clipId, index === 0);
    });
    return true;
  }

  function storeClip(text, clipId, selectionUrl) {
    var url = window.location.href;
    var createdAt = new Date().toISOString();
    chrome.storage.local.get(
      {
        clips: [],
        noteTitle: "",
        sourceUrl: "",
        createdAt: ""
      },
      function (data) {
        var clip = {
          id: clipId,
          text: text,
          url: url,
          createdAt: createdAt,
          selectionUrl: selectionUrl || ""
        };
        var updatedClips = data.clips.concat(clip);
        var update = {
          clips: updatedClips,
          sourceUrl: url,
          createdAt: data.createdAt || createdAt
        };
        if (!data.noteTitle) {
          update.noteTitle = document.title || "Web Clippings";
        }
        chrome.storage.local.set(update);
      }
    );

    chrome.runtime.sendMessage({ type: "clipAdded", clipId: clipId }, function () {
      void chrome.runtime.lastError;
    });
  }

  function captureSelection(range, text) {
    if (!range || !text) {
      return;
    }

    var clipId = createClipId();
    var selectionUrl = buildSelectionUrl(text);
    var didHighlight = highlightRange(range, clipId);
    if (!didHighlight) {
      console.warn("Obsidian clipper could not highlight selection.");
    }

    storeClip(text, clipId, selectionUrl);
  }

  function unwrapHighlight(element) {
    if (!element || !element.parentNode) {
      return;
    }
    var parent = element.parentNode;
    while (element.firstChild) {
      parent.insertBefore(element.firstChild, element);
    }
    parent.removeChild(element);
  }

  function scrollToHighlight(clipId) {
    var target = document.getElementById(clipId);
    if (!target) {
      var escapedId = window.CSS && CSS.escape ? CSS.escape(clipId) : clipId;
      target = document.querySelector(
        "[data-obsidian-clipper=\"" + escapedId + "\"]"
      );
    }
    if (!target) {
      return;
    }
    target.classList.add(ACTIVE_CLASS);
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(function () {
      target.classList.remove(ACTIVE_CLASS);
    }, 1400);
  }

  function removeHighlight(clipId) {
    var escapedId = window.CSS && CSS.escape ? CSS.escape(clipId) : clipId;
    var targets = document.querySelectorAll(
      "[data-obsidian-clipper=\"" + escapedId + "\"]"
    );
    if (!targets.length) {
      var single = document.getElementById(clipId);
      if (single && single.getAttribute("data-obsidian-clipper")) {
        unwrapHighlight(single);
      }
      return;
    }
    targets.forEach(function (node) {
      unwrapHighlight(node);
    });
  }

  function clearHighlights() {
    var highlights = document.querySelectorAll("[data-obsidian-clipper]");
    highlights.forEach(function (node) {
      unwrapHighlight(node);
    });
  }

  button.addEventListener("click", function (event) {
    event.preventDefault();
    event.stopPropagation();
    if (!activeRange || !activeText) {
      return;
    }

    captureSelection(activeRange, activeText);
    activeRange = null;
    activeText = "";
    hideButton();
    if (window.getSelection) {
      window.getSelection().removeAllRanges();
    }
  });

  document.addEventListener(
    "mouseup",
    function () {
      scheduleSelectionCheck();
    },
    true
  );

  document.addEventListener(
    "keyup",
    function () {
      scheduleSelectionCheck();
    },
    true
  );

  document.addEventListener(
    "selectionchange",
    function () {
      scheduleSelectionCheck();
    },
    true
  );

  document.addEventListener(
    "copy",
    function () {
      var range = getSelectionRange();
      if (!range) {
        return;
      }
      var text = String(window.getSelection().toString() || "").trim();
      if (!text) {
        return;
      }
      var clonedRange = range.cloneRange();
      setTimeout(function () {
        captureSelection(clonedRange, text);
      }, 0);
    },
    true
  );

  document.addEventListener(
    "mousedown",
    function (event) {
      if (event.target !== button) {
        hideButton();
      }
    },
    true
  );

  document.addEventListener(
    "scroll",
    function () {
      hideButton();
    },
    true
  );

  chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    if (!message || !message.type) {
      return;
    }
    if (message.type === "scrollToClip" && message.clipId) {
      scrollToHighlight(message.clipId);
    }
    if (message.type === "removeHighlight" && message.clipId) {
      removeHighlight(message.clipId);
    }
    if (message.type === "clearHighlights") {
      clearHighlights();
    }
    if (sendResponse) {
      sendResponse({ ok: true });
    }
  });
})();
