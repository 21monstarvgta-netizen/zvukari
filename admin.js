let adminToken = '';
let adminSession = '';

window.showAdmin = function showAdmin() {
  stopAll();
  if (adminToken) return openAdminPanel();
  view.innerHTML = `<div class="admin"><button class="back" id="back">← В каталог</button><h1>Вход для администратора</h1><p>Войди, чтобы добавлять инструменты и управлять встроенным каталогом.</p><form id="login-form" class="form-card"><label class="field">Логин<input name="username" autocomplete="username" required placeholder="DJArthur"></label><label class="field">Пароль от сайта<input name="password" type="password" autocomplete="current-password" required></label><label class="field">Ключ GitHub<input name="token" type="password" autocomplete="off" required placeholder="github_pat_..."></label><button class="primary" type="submit">Войти в админку</button><p class="status" id="login-status" role="status"></p></form></div>`;
  document.querySelector('#back').onclick = () => location.hash = '/';
  document.querySelector('#login-form').onsubmit = async e => {
    e.preventDefault();
    const form = e.currentTarget, status = document.querySelector('#login-status');
    const button = form.querySelector('button[type=submit]');
    const cfg = window.APP_CONFIG || {};
    if (!cfg.owner || !cfg.repo || !cfg.authUrl) {
      status.textContent = 'Админка ещё не подключена. Заполни config.js и разверни auth-worker.js.';
      return;
    }
    button.disabled = true;
    try {
      const username = form.elements.username.value.trim();
      const password = form.elements.password.value;
      const key = form.elements.token.value.trim();
      status.textContent = 'Проверяю данные…';
      const response = await fetch(`${cfg.authUrl.replace(/\/$/,'')}/login`, {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({username,password})
      });
      const result = await response.json();
      if (!response.ok || !result.session) throw new Error(result.error || `Ошибка входа: ${response.status}`);
      adminSession = result.session;
      await gh(cfg.owner,cfg.repo,'instruments.json','GET',null,key);
      adminToken = key;
      form.reset();
      openAdminPanel();
    } catch (error) { status.textContent = error.message || 'Не удалось войти.'; }
    finally { button.disabled = false; }
  };
};

async function openAdminPanel() {
  renderAdmin();
  const cfg = window.APP_CONFIG;
  const form = document.querySelector('#admin-form');
  form.elements.owner.value = cfg.owner;
  form.elements.repo.value = cfg.repo;
  form.elements.token.value = adminToken;
  form.querySelector('.form-card').hidden = true;
  const heading = document.querySelector('.admin h1');
  heading.textContent = 'Админ панель';
  heading.nextElementSibling.textContent = 'Добавляй инструменты и выбирай, какие встроенные инструменты видны посетителям.';
  const logout = document.createElement('button');
  logout.type = 'button'; logout.className = 'secondary'; logout.textContent = 'Выйти';
  logout.onclick = () => {adminToken=''; adminSession=''; window.showAdmin();};
  heading.before(logout);
  const visibility = document.createElement('section');
  visibility.className = 'form-card';
  visibility.innerHTML = `<h2>Встроенные инструменты</h2><p class="help">Скрытые инструменты пропадут из публичного каталога. Их можно вернуть в любой момент.</p><div id="builtin-list"></div><button id="save-visibility" class="secondary" type="button">Сохранить видимость</button><p id="visibility-status" class="status" role="status"></p>`;
  form.before(visibility);
  const list = visibility.querySelector('#builtin-list');
  for (const item of builtins) {
    const label = document.createElement('label');
    label.className = 'visibility-row';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox'; checkbox.value = item.id; checkbox.checked = !hiddenBuiltins.has(item.id);
    label.append(checkbox, document.createTextNode(item.name));
    list.append(label);
  }
  visibility.querySelector('#save-visibility').onclick = async () => {
    const button = visibility.querySelector('#save-visibility');
    const status = visibility.querySelector('#visibility-status');
    button.disabled = true; status.textContent = 'Сохраняю…';
    try {
      const current = await gh(cfg.owner,cfg.repo,'visibility.json','GET',null,adminToken);
      const hidden = [...list.querySelectorAll('input:not(:checked)')].map(x=>x.value);
      const file = new File([JSON.stringify({hidden},null,2)],'visibility.json',{type:'application/json'});
      await gh(cfg.owner,cfg.repo,'visibility.json','PUT',{
        message:'Update built-in instrument visibility',
        content:await base64(file),
        ...(current ? {sha:current.sha} : {})
      },adminToken);
      hiddenBuiltins = new Set(hidden);
      status.textContent = 'Сохранено. Обновление появится после публикации GitHub Pages.';
    } catch (error) { status.textContent = `Не удалось сохранить: ${error.message}`; }
    finally { button.disabled = false; }
  };
}
