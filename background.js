var AUTO_OPEN_HOSTS = ["gemini.com", "chatgpt.com"];

function enableSidePanelOnActionClick() {
  if (!chrome.sidePanel || !chrome.sidePanel.setPanelBehavior) {
    return;
  }
  chrome.sidePanel.setPanelBehavior(
    { openPanelOnActionClick: true },
    function () {
      void chrome.runtime.lastError;
    }
  );
}

chrome.runtime.onInstalled.addListener(enableSidePanelOnActionClick);
chrome.runtime.onStartup.addListener(enableSidePanelOnActionClick);
enableSidePanelOnActionClick();

function isAutoOpenUrl(url) {
  if (!url || !/^https?:/i.test(url)) {
    return false;
  }
  try {
    var hostname = new URL(url).hostname;
    return AUTO_OPEN_HOSTS.some(function (host) {
      return hostname === host || hostname.endsWith("." + host);
    });
  } catch (error) {
    return false;
  }
}

function openSidePanelForTab(tabId) {
  if (!chrome.sidePanel || !chrome.sidePanel.setOptions) {
    return;
  }
  chrome.sidePanel.setOptions(
    {
      tabId: tabId,
      path: "sidepanel.html",
      enabled: true
    },
    function () {
      void chrome.runtime.lastError;
    }
  );
  if (chrome.sidePanel.open) {
    chrome.sidePanel.open({ tabId: tabId }, function () {
      void chrome.runtime.lastError;
    });
  }
}

function maybeAutoOpen(tabId, url) {
  if (!isAutoOpenUrl(url)) {
    return;
  }
  openSidePanelForTab(tabId);
}

chrome.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
  if (changeInfo && changeInfo.url) {
    maybeAutoOpen(tabId, changeInfo.url);
    return;
  }
  if (changeInfo && changeInfo.status === "complete" && tab && tab.url) {
    maybeAutoOpen(tabId, tab.url);
  }
});

chrome.tabs.onActivated.addListener(function (activeInfo) {
  chrome.tabs.get(activeInfo.tabId, function (tab) {
    if (tab && tab.url) {
      maybeAutoOpen(activeInfo.tabId, tab.url);
    }
  });
});
