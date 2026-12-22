// nav 항목은 여기서만 관리합니다. 모든 페이지의 header는 이 파일이 그립니다.
const NAV_ITEMS = [
  { label: 'Study', href: 'index.html#study' },
  { label: 'Build', href: 'index.html#build' },
  { label: 'Write', href: 'index.html#write' },
  { label: 'Algorithm', href: 'pages/algorithm.html' },
  { label: 'GitHub', href: 'https://github.com/undcore', external: true },
  { label: 'Blog', href: 'https://rungch.tistory.com', external: true },
];

const inPagesDirectory = window.location.pathname.includes('/pages/');
// 404는 어떤 깊이의 주소에서도 뜨므로 루트 기준 경로를 쓴다
const isNotFound = Boolean(document.querySelector('.notfound'));
const basePath = isNotFound ? '/' : inPagesDirectory ? '../' : './';
const currentPage = window.location.pathname.split('/').pop() || 'index.html';

const navigationLinksMarkup = NAV_ITEMS.map(function (item) {
  const href = item.external ? item.href : basePath + item.href;
  const isActive = !item.external && item.href.endsWith(currentPage);
  const externalAttributes = item.external ? ' target="_blank" rel="noreferrer"' : '';
  return '<a' + (isActive ? ' aria-current="page"' : '') + ' href="' + href + '"' + externalAttributes + '>' + item.label + '</a>';
}).join('');

const siteHeader = document.querySelector('.site-header');
siteHeader.innerHTML =
  '<a class="wordmark" href="' + basePath + 'index.html">undcore</a>' +
  '<button class="menu-button" type="button" aria-expanded="false" aria-controls="site-nav">메뉴</button>' +
  '<nav id="site-nav" class="site-nav" aria-label="주요 메뉴">' + navigationLinksMarkup + '</nav>';

const menuButton = siteHeader.querySelector('.menu-button');
const siteNavigation = siteHeader.querySelector('.site-nav');
const navigationLinks = siteHeader.querySelectorAll('.site-nav a');

menuButton.addEventListener('click', function () {
  const isMenuOpen = siteNavigation.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(isMenuOpen));
});

navigationLinks.forEach(function (navigationLink) {
  navigationLink.addEventListener('click', function () {
    siteNavigation.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
  });
});

document.addEventListener('keydown', function (event) {
  if (event.key !== 'Escape' || !siteNavigation.classList.contains('open')) return;
  siteNavigation.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.focus();
});

const yearElement = document.querySelector('#year');
if (yearElement) {
  yearElement.textContent = String(new Date().getFullYear());
}
