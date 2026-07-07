const { app, Tray, Menu, nativeImage } = require('electron');
const path = require('path');

function getTrayIcon() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  const image = nativeImage.createFromPath(iconPath);
  return image.resize({ width: 18, height: 18 });
}

function createAppTray(monitorWindow) {
  const tray = new Tray(getTrayIcon());
  tray.setToolTip('AI API Monitor');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示窗口',
      click: () => monitorWindow.showPanel(),
    },
    {
      label: '隐藏窗口',
      click: () => monitorWindow.hidePanel(),
    },
    { type: 'separator' },
    {
      label: '退出程序',
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => monitorWindow.togglePanel());

  return tray;
}

module.exports = { createAppTray };
