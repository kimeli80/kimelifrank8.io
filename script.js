const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#site-nav');

menuButton.addEventListener('click', () => {
  const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Open navigation' : 'Close navigation');
  navigation.classList.toggle('open', !isOpen);
});

navigation.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open navigation');
    navigation.classList.remove('open');
  });
});

document.querySelector('#year').textContent = new Date().getFullYear();

const DB_NAME = 'frank-kimeli-portfolio';
const DB_VERSION = 1;
const defaultFolders = [
  { id: 'all', name: 'All work', fixed: true },
  { id: 'data', name: 'Data & reports' },
  { id: 'it', name: 'ICT & networks' },
  { id: 'projects', name: 'Projects' },
];
const folderList = document.querySelector('#folder-list');
const fileGrid = document.querySelector('#file-grid');
const emptyLibrary = document.querySelector('#empty-library');
const libraryStatus = document.querySelector('#library-status');
const fileInput = document.querySelector('#file-input');
let activeFolder = 'all';
let folders = [...defaultFolders];
let database;

function openLibrary() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('files', { keyPath: 'id', autoIncrement: true });
      store.createIndex('folderId', 'folderId', { unique: false });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function readFiles() {
  return new Promise((resolve, reject) => {
    const request = database.transaction('files').objectStore('files').getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function saveFile(file, folderId) {
  return new Promise((resolve, reject) => {
    const request = database.transaction('files', 'readwrite').objectStore('files').add({
      name: file.name, type: file.type || 'application/octet-stream', size: file.size,
      added: Date.now(), folderId, blob: file,
    });
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
  });
}

function removeFile(id) {
  return new Promise((resolve, reject) => {
    const request = database.transaction('files', 'readwrite').objectStore('files').delete(id);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
  });
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function iconFor(file) {
  if (file.type.startsWith('image/')) return '▧';
  if (file.type.includes('pdf')) return 'PDF';
  if (file.type.includes('spreadsheet') || /\.(xlsx?|csv)$/i.test(file.name)) return 'XLS';
  if (file.type.includes('presentation') || /\.pptx?$/i.test(file.name)) return 'PPT';
  if (/\.(zip|rar|7z)$/i.test(file.name)) return 'ZIP';
  if (/\.(py|kt|java|js|html|css|c|cpp|sql)$/i.test(file.name)) return '</>';
  return 'FILE';
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderFolders(files) {
  folderList.replaceChildren();
  folders.forEach((folder) => {
    const count = folder.id === 'all' ? files.length : files.filter((file) => file.folderId === folder.id).length;
    const chip = makeElement('div', `folder-chip${activeFolder === folder.id ? ' active' : ''}`);
    const button = makeElement('button', 'folder-select');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(activeFolder === folder.id));
    button.append(makeElement('span', 'folder-glyph', folder.id === 'all' ? '▦' : '▰'));
    button.append(document.createTextNode(folder.name));
    button.append(makeElement('span', 'folder-count', String(count)));
    if (!folder.fixed) {
      const remove = makeElement('button', 'folder-remove', '×');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Delete ${folder.name} folder`);
      remove.addEventListener('click', (event) => {
        event.stopPropagation();
        deleteFolder(folder);
      });
      chip.append(remove);
    }
    button.addEventListener('click', () => { activeFolder = folder.id; refreshLibrary(); });
    chip.prepend(button);
    folderList.append(chip);
  });
  const addFolder = makeElement('button', 'folder-add', '+ New folder');
  addFolder.type = 'button';
  addFolder.addEventListener('click', showFolderForm);
  folderList.append(addFolder);
}

async function deleteFolder(folder) {
  if (filesInFolder((await readFiles()), folder.id).length) {
    setStatus('Move or delete the files in this folder before removing it.');
    return;
  }
  folders = folders.filter((item) => item.id !== folder.id);
  if (activeFolder === folder.id) activeFolder = 'all';
  persistFolders();
  refreshLibrary();
}

function filesInFolder(files, folderId) {
  return files.filter((file) => file.folderId === folderId);
}

function setStatus(message) {
  libraryStatus.textContent = message;
}

function renderFiles(files) {
  const visible = activeFolder === 'all' ? files : filesInFolder(files, activeFolder);
  fileGrid.replaceChildren();
  visible.forEach((file) => {
    const card = makeElement('article', 'file-card');
    const top = makeElement('div', 'file-card-top');
    top.append(makeElement('span', 'file-icon', iconFor(file)));
    const actions = makeElement('div', 'file-actions');
    const view = makeElement('button', 'file-action', 'View');
    view.type = 'button';
    view.addEventListener('click', () => viewFile(file));
    const remove = makeElement('button', 'file-action file-delete', 'Remove');
    remove.type = 'button';
    remove.addEventListener('click', async () => {
      await removeFile(file.id);
      setStatus(`${file.name} removed from your library.`);
      refreshLibrary();
    });
    actions.append(view, remove);
    top.append(actions);
    const folder = folders.find((item) => item.id === file.folderId);
    card.append(top, makeElement('h3', 'file-name', file.name), makeElement('div', 'file-meta', `${folder?.name || 'Project'} · ${formatSize(file.size)}`));
    const download = makeElement('a', 'file-download', 'Open / download ↗');
    download.download = file.name;
    download.addEventListener('click', (event) => {
      event.preventDefault();
      const url = URL.createObjectURL(file.blob);
      download.href = url;
      download.click();
      setTimeout(() => { URL.revokeObjectURL(url); download.removeAttribute('href'); }, 1000);
    }, { once: true });
    card.append(download);
    fileGrid.append(card);
  });
  const noFiles = visible.length === 0;
  emptyLibrary.hidden = !noFiles;
  fileGrid.hidden = noFiles;
  if (files.length) {
    emptyLibrary.querySelector('h3').textContent = noFiles ? 'Nothing in this folder yet.' : '';
    emptyLibrary.querySelector('p').textContent = noFiles ? 'Add a file here or choose another folder.' : '';
  } else {
    emptyLibrary.querySelector('h3').textContent = 'Your first project goes here.';
    emptyLibrary.querySelector('p').textContent = 'Create a folder, then add files that show your skills in action.';
  }
  renderFolders(files);
}

async function refreshLibrary() {
  const files = await readFiles();
  renderFiles(files);
}

function persistFolders() {
  localStorage.setItem('frank-portfolio-folders', JSON.stringify(folders.filter((folder) => !folder.fixed)));
}

function restoreFolders() {
  try {
    const saved = JSON.parse(localStorage.getItem('frank-portfolio-folders') || '[]');
    folders = [...defaultFolders, ...saved.filter((item) => item?.id && item?.name)];
  } catch {
    folders = [...defaultFolders];
  }
}

function showFolderForm() {
  const form = document.querySelector('#folder-form');
  form.classList.add('visible');
  document.querySelector('#folder-name').focus();
}

async function viewFile(file) {
  if (file.type.startsWith('image/') || file.type === 'application/pdf' || file.type.startsWith('text/')) {
    const url = URL.createObjectURL(file.blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } else {
    setStatus(`Use “Open / download” to save ${file.name} to your device.`);
  }
}

document.querySelector('#folder-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = document.querySelector('#folder-name');
  const name = input.value.trim();
  if (!name) return;
  if (folders.some((folder) => folder.name.toLowerCase() === name.toLowerCase())) {
    setStatus('A folder with that name already exists.');
    input.focus();
    return;
  }
  const id = `folder-${Date.now()}`;
  folders.push({ id, name });
  activeFolder = id;
  persistFolders();
  event.target.reset();
  event.target.classList.remove('visible');
  refreshLibrary();
  setStatus(`Folder “${name}” created. Add files to get started.`);
});

document.querySelector('#cancel-folder').addEventListener('click', () => {
  document.querySelector('#folder-form').classList.remove('visible');
});

function chooseFiles() {
  fileInput.click();
}

document.querySelector('#upload-trigger').addEventListener('click', chooseFiles);
document.querySelector('#empty-upload').addEventListener('click', chooseFiles);
fileInput.addEventListener('change', async () => {
  const files = [...fileInput.files];
  if (!files.length) return;
  let destination = activeFolder;
  if (destination === 'all') {
    destination = 'projects';
    if (!destination) {
      destination = 'projects';
      setStatus('Files are being added to the Projects folder.');
    }
  }
  try {
    for (const file of files) await saveFile(file, destination);
    setStatus(`${files.length} file${files.length === 1 ? '' : 's'} added to ${folders.find((folder) => folder.id === destination)?.name || 'Projects'}.`);
    activeFolder = destination;
    await refreshLibrary();
  } catch (error) {
    setStatus(error?.name === 'QuotaExceededError' ? 'This browser is out of storage space. Remove large files and try again.' : 'The browser could not save these files. Try smaller files or another browser.');
  }
  fileInput.value = '';
});

(async () => {
  restoreFolders();
  try {
    database = await openLibrary();
    await refreshLibrary();
  } catch {
    setStatus('File storage is not available here. Open the portfolio in a modern browser.');
  }
})();
