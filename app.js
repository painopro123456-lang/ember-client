(() => {
  const API = 'https://api.modrinth.com/v2/search';
  const CDN_FALLBACK = 'https://cdn.modrinth.com';
  const savedKey = 'ember-library-v1';
  const profileKey = 'ember-profile-v1';
  const state = { view: 'home', activeFilters: { packs: 'all', mods: 'all' }, projects: new Map(), pages: { packs: 0, mods: 0 }, loadingMore: { packs: false, mods: false }, libraryFilter: 'all' };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const shortCount = value => {
    const number = Number(value) || 0;
    return number >= 1e6 ? `${(number / 1e6).toFixed(number >= 1e7 ? 0 : 1)}m` : number >= 1e3 ? `${(number / 1e3).toFixed(number >= 1e5 ? 0 : 1)}k` : number.toLocaleString();
  };
  const dateLabel = value => {
    if (!value) return 'Recently updated';
    const days = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86400000));
    return days === 0 ? 'Updated today' : days === 1 ? 'Updated yesterday' : `Updated ${days}d ago`;
  };
  const libraryRead = () => { try { const saved = JSON.parse(localStorage.getItem(savedKey) || '[]'); return Array.isArray(saved) ? saved : []; } catch { return []; } };
  const libraryWrite = items => { try { localStorage.setItem(savedKey, JSON.stringify(items)); } catch { toast('Your browser could not save the library.'); } updateCounts(); };
  const profileRead = () => { try { const saved = JSON.parse(localStorage.getItem(profileKey) || '{}'); return { version: saved.version || '1.21.1', loader: saved.loader || 'fabric' }; } catch { return { version: '1.21.1', loader: 'fabric' }; } };
  const loaderName = value => ({ fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge', quilt: 'Quilt', vanilla: 'Vanilla' })[value] || 'Fabric';
  function syncProfile() {
    const profile = profileRead();
    $('#profile-version').value = profile.version;
    $('#profile-loader').value = profile.loader;
    $('#home-profile-meta').textContent = `${profile.version} · ${loaderName(profile.loader)}`;
  }
  function saveProfile() {
    const profile = { version: $('#profile-version').value, loader: $('#profile-loader').value };
    try { localStorage.setItem(profileKey, JSON.stringify(profile)); } catch { toast('Your browser could not save this profile.'); }
    syncProfile();
  }
  const isSaved = id => libraryRead().some(item => item.id === id);
  const iconFor = (project, size = 64) => project.icon_url || `${CDN_FALLBACK}/data/${encodeURIComponent(project.project_id)}/icon.png?size=${size}`;

  async function searchProjects(type, { query = '', loader = 'all', sort = 'downloads', offset = 0, limit = 12 } = {}) {
    const facets = [[`project_type:${type}`]];
    if (loader !== 'all') facets.push([`categories:${loader}`]);
    const url = new URL(API);
    url.searchParams.set('query', query);
    url.searchParams.set('facets', JSON.stringify(facets));
    url.searchParams.set('index', sort);
    url.searchParams.set('offset', String(offset));
    url.searchParams.set('limit', String(limit));
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Modrinth responded with ${response.status}`);
    const payload = await response.json();
    return { hits: Array.isArray(payload.hits) ? payload.hits : [], total: payload.total || 0 };
  }

  function projectCard(project, type, compact = false) {
    state.projects.set(project.project_id, project);
    const image = project.gallery?.[0] || iconFor(project, 384);
    const icon = iconFor(project, 128);
    const loader = (project.display_categories || project.categories || []).find(value => ['fabric', 'forge', 'neoforge', 'quilt'].includes(value));
    const saved = isSaved(project.project_id);
    const projectJson = encodeURIComponent(JSON.stringify(project));
    if (compact) return `<button class="mini-mod" data-project="${escapeHtml(project.project_id)}" aria-label="View ${escapeHtml(project.title)}"><img src="${escapeHtml(icon)}" alt="" loading="lazy" onerror="this.src='${CDN_FALLBACK}/data/${escapeHtml(project.project_id)}/icon.png'" /><span><strong>${escapeHtml(project.title)}</strong><small>${shortCount(project.downloads)} downloads${loader ? ` · ${escapeHtml(loader)}` : ''}</small></span></button>`;
    return `<article class="project-card" data-project="${escapeHtml(project.project_id)}" data-project-data="${projectJson}" tabindex="0" role="button" aria-label="View ${escapeHtml(project.title)} details">
      <div class="project-cover"><img src="${escapeHtml(image)}" alt="" loading="lazy" onerror="this.src='${escapeHtml(icon)}';this.onerror=null" /><span class="cover-chip">${escapeHtml(loader || (type === 'modpack' ? 'MODPACK' : 'MOD'))}</span><img class="project-icon" src="${escapeHtml(icon)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'" /><button class="save-mini" data-save="${escapeHtml(project.project_id)}" aria-label="${saved ? 'Remove from' : 'Save to'} library">${saved ? '✓ Saved' : '+ Save'}</button></div>
      <div class="project-info"><h3>${escapeHtml(project.title)}</h3><p>${escapeHtml(project.description || 'A community project for your next Minecraft world.')}</p><div class="project-foot"><span class="plays">↗ ${shortCount(project.downloads)} downloads</span><span>${dateLabel(project.date_modified)}</span></div></div>
    </article>`;
  }

  function renderCards(target, projects, type) {
    const container = $(target);
    if (!projects.length) { container.innerHTML = `<div class="empty-results"><span>✳</span><strong>No ${type === 'modpack' ? 'modpacks' : 'mods'} found.</strong><small>Try another search or loader filter.</small></div>`; return; }
    container.innerHTML = projects.map(project => projectCard(project, type)).join('');
  }

  function emptyError(target, kind, retry) {
    $(target).innerHTML = `<div class="empty-results"><span>⌁</span><strong>Couldn’t reach Modrinth.</strong><small>${escapeHtml(kind)} need a connection to Modrinth’s public catalog.</small><button class="text-button retry-button" data-retry="${retry}">Try again →</button></div>`;
  }

  async function loadHome() {
    try {
      const [packs, mods] = await Promise.all([
        searchProjects('modpack', { limit: 3 }),
        searchProjects('mod', { limit: 4 })
      ]);
      renderCards('#home-packs', packs.hits, 'modpack');
      $('#home-mod-list').innerHTML = mods.hits.length ? mods.hits.map(project => projectCard(project, 'mod', true)).join('') : '<div class="empty-results"><strong>No popular mods available right now.</strong></div>';
    } catch { emptyError('#home-packs', 'Popular modpacks', 'home'); $('#home-mod-list').innerHTML = ''; }
  }

  function sortValue(view) { return $(`#${view === 'packs' ? 'pack' : 'mod'}-sort`).value; }
  function queryValue(view) { return $(`#${view === 'packs' ? 'pack' : 'mod'}-search`).value.trim(); }
  async function loadCatalog(view, append = false) {
    const kind = view === 'packs' ? 'modpack' : 'mod';
    const target = view === 'packs' ? '#pack-results' : '#mod-results';
    const offset = append ? state.pages[view] * 12 : 0;
    if (append && state.loadingMore[view]) return;
    state.loadingMore[view] = append;
    if (!append) {
      state.pages[view] = 0;
      $(target).innerHTML = `<div class="loading-card"><span class="spinner"></span> Searching ${view === 'packs' ? 'modpacks' : 'mods'} on Modrinth…</div>`;
    }
    const loadButton = $(`#${view}-more`);
    loadButton.disabled = true;
    try {
      const result = await searchProjects(kind, { query: queryValue(view), loader: state.activeFilters[view], sort: sortValue(view), offset, limit: 12 });
      if (append) {
        const fresh = result.hits.filter(project => !state.projects.has(`shown:${view}:${project.project_id}`));
        fresh.forEach(project => state.projects.set(`shown:${view}:${project.project_id}`, true));
        $(target).insertAdjacentHTML('beforeend', fresh.map(project => projectCard(project, kind)).join(''));
      } else {
        renderCards(target, result.hits, kind);
        result.hits.forEach(project => state.projects.set(`shown:${view}:${project.project_id}`, true));
      }
      state.pages[view] = Math.floor(offset / 12) + 1;
      const count = view === 'packs' ? '#pack-results-count' : '#mod-results-count';
      $(count).textContent = `${shortCount(result.total)} projects`;
      loadButton.hidden = offset + result.hits.length >= result.total || result.hits.length === 0;
    } catch { if (!append) emptyError(target, view === 'packs' ? 'Modpack search' : 'Mod search', view); loadButton.hidden = true; }
    finally { state.loadingMore[view] = false; loadButton.disabled = false; }
  }

  let debounce;
  function scheduleSearch(view) { clearTimeout(debounce); debounce = setTimeout(() => loadCatalog(view), 280); }
  function showView(name) {
    state.view = name;
    $$('.view').forEach(view => { const active = view.id === `view-${name}`; view.hidden = !active; view.classList.toggle('active-view', active); });
    $$('.nav-item[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === name));
    $('#breadcrumb-current').textContent = name.toUpperCase();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (name === 'modpacks') loadCatalog('packs');
    if (name === 'mods') loadCatalog('mods');
    if (name === 'library') renderLibrary();
  }

  function updateCounts() {
    const items = libraryRead();
    const packs = items.filter(item => item.type === 'modpack').length;
    $('#pack-count').textContent = String(packs);
    $('#library-pack-count').textContent = String(packs);
    $('#library-mod-count').textContent = String(items.filter(item => item.type === 'mod').length);
    $('#library-total-count').textContent = String(items.length);
  }

  function saveProject(project, type = project.project_type || 'mod') {
    if (!project?.project_id) return;
    const current = libraryRead();
    if (current.some(item => item.id === project.project_id)) {
      libraryWrite(current.filter(item => item.id !== project.project_id));
      toast('Removed from your library.');
    } else {
      const item = { id: project.project_id, type, title: project.title, description: project.description, icon_url: project.icon_url, downloads: project.downloads, categories: project.categories, date_modified: project.date_modified, author: project.author, slug: project.slug, saved_at: new Date().toISOString() };
      libraryWrite([...current, item]);
      toast(`Saved ${project.title} to your library.`);
    }
    const modal = $('#project-modal');
    if (!modal.hidden && $('#modal-save').dataset.id === project.project_id) updateModalButton(project);
    if (state.view === 'library') renderLibrary();
    $$('.save-mini[data-save]').forEach(button => { if (button.dataset.save === project.project_id) { button.textContent = isSaved(project.project_id) ? '✓ Saved' : '+ Save'; button.setAttribute('aria-label', `${isSaved(project.project_id) ? 'Remove from' : 'Save to'} library`); } });
  }

  function updateModalButton(project) {
    const button = $('#modal-save');
    const saved = isSaved(project.project_id);
    button.textContent = saved ? '✓ Saved to library' : '＋ Save to library';
    button.classList.toggle('is-saved', saved);
  }

  function openProject(project) {
    if (!project) return;
    state.projects.set(project.project_id, project);
    const kind = project.project_type || 'mod';
    const cover = project.gallery?.[0] || project.icon_url || '';
    const icon = project.icon_url || '';
    $('#modal-cover-image').src = cover;
    $('#modal-cover-image').style.visibility = cover ? 'visible' : 'hidden';
    $('#modal-icon').src = icon;
    $('#modal-icon').style.visibility = icon ? 'visible' : 'hidden';
    $('#modal-title').textContent = project.title || 'Untitled project';
    $('#modal-description').textContent = project.description || 'A community project for your next Minecraft world.';
    $('#modal-type').textContent = kind.toUpperCase();
    $('#modal-loader').textContent = (project.display_categories || project.categories || []).filter(value => ['fabric', 'forge', 'neoforge', 'quilt'].includes(value)).join(' · ');
    $('#modal-downloads').textContent = shortCount(project.downloads);
    $('#modal-followers').textContent = shortCount(project.followers);
    $('#modal-version').textContent = project.versions?.[0] || 'See versions';
    $('#modal-link').href = `https://modrinth.com/${kind}/${encodeURIComponent(project.slug || project.project_id)}`;
    $('#modal-credit').innerHTML = project.author ? `Published by <a href="https://modrinth.com/user/${encodeURIComponent(project.author)}" target="_blank" rel="noopener noreferrer">${escapeHtml(project.author)}</a> · ${escapeHtml(dateLabel(project.date_modified))}` : escapeHtml(dateLabel(project.date_modified));
    $('#modal-save').dataset.id = project.project_id;
    $('#modal-save').dataset.type = kind;
    updateModalButton(project);
    $('#project-modal').hidden = false;
    $('#modal-close').focus();
  }

  function renderLibrary() {
    const items = libraryRead().filter(item => state.libraryFilter === 'all' || item.type === state.libraryFilter);
    const container = $('#library-results');
    if (!items.length) {
      const filtered = state.libraryFilter !== 'all';
      container.innerHTML = `<div class="library-empty"><span class="empty-orb">${filtered ? '▤' : '✳'}</span><strong>${filtered ? 'Nothing saved here yet.' : 'Your next favorite starts here.'}</strong><p>${filtered ? 'Save a project while browsing to see it here.' : 'Browse the community catalog and save modpacks or mods to keep them close.'}</p><button class="button button-dark" data-go="${state.libraryFilter === 'mod' ? 'mods' : 'modpacks'}">Explore ${state.libraryFilter === 'mod' ? 'mods' : 'modpacks'} <span>→</span></button></div>`;
      return;
    }
    container.innerHTML = items.map(item => projectCard({ ...item, project_id: item.id, icon_url: item.icon_url }, item.type)).join('');
  }

  let toastTimer;
  function toast(message) { const element = $('#toast'); element.textContent = message; element.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => element.classList.remove('show'), 2600); }

  document.addEventListener('click', event => {
    const nav = event.target.closest('[data-view]');
    if (nav) { showView(nav.dataset.view); return; }
    const go = event.target.closest('[data-go]');
    if (go) { showView(go.dataset.go); return; }
    const filter = event.target.closest('[data-filter]');
    if (filter) {
      const group = filter.closest('[data-filters]').dataset.filters;
      state.activeFilters[group] = filter.dataset.filter;
      $$('.filter-pill', filter.parentElement).forEach(button => button.classList.toggle('selected', button === filter));
      loadCatalog(group);
      return;
    }
    const libraryFilter = event.target.closest('[data-library-filter]');
    if (libraryFilter) { state.libraryFilter = libraryFilter.dataset.libraryFilter; $$('.library-tabs .filter-pill').forEach(button => button.classList.toggle('selected', button === libraryFilter)); renderLibrary(); return; }
    const retry = event.target.closest('[data-retry]');
    if (retry) { if (retry.dataset.retry === 'home') loadHome(); else loadCatalog(retry.dataset.retry); return; }
    const save = event.target.closest('[data-save]');
    if (save) { event.stopPropagation(); const project = state.projects.get(save.dataset.save); if (project) saveProject(project); return; }
    const card = event.target.closest('[data-project]');
    if (card) {
      let project = state.projects.get(card.dataset.project);
      if (!project && card.dataset.projectData) { try { project = JSON.parse(decodeURIComponent(card.dataset.projectData)); } catch {} }
      if (project) openProject(project);
      return;
    }
    if (event.target.closest('#modal-close') || event.target.id === 'project-modal') { $('#project-modal').hidden = true; return; }
    if (event.target.closest('#modal-save')) { const id = $('#modal-save').dataset.id; const project = state.projects.get(id); if (project) saveProject(project, $('#modal-save').dataset.type); return; }
    if (event.target.closest('#launch-button')) { const profile = profileRead(); toast(`Desktop runtime needed to launch ${profile.version} with ${loaderName(profile.loader)}.`); return; }
    if (event.target.closest('#profile-button')) { toast('Profile switching is coming with the desktop runtime.'); }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') $('#project-modal').hidden = true;
    if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName) && $('#project-modal').hidden) {
      event.preventDefault();
      if (state.view === 'modpacks') $('#pack-search').focus();
      else { showView('mods'); $('#mod-search').focus(); }
    }
    const card = event.target.closest?.('[data-project]');
    if (card && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); card.click(); }
  });

  $('#pack-search').addEventListener('input', () => scheduleSearch('packs'));
  $('#mod-search').addEventListener('input', () => scheduleSearch('mods'));
  $('#pack-sort').addEventListener('change', () => loadCatalog('packs'));
  $('#mod-sort').addEventListener('change', () => loadCatalog('mods'));
  $('#packs-more').addEventListener('click', () => loadCatalog('packs', true));
  $('#mods-more').addEventListener('click', () => loadCatalog('mods', true));
  $('#profile-version').addEventListener('change', saveProfile);
  $('#profile-loader').addEventListener('change', saveProfile);
  syncProfile();
  updateCounts();
  loadHome();
})();
